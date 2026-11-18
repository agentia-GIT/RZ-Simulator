/*
 * This file is part of the Education Network Simulator project and covered 
 * by GPLv3 license. See full terms in the LICENSE file at the root folder
 * or at http://www.gnu.org/licenses/gpl-3.0.html.
 *
 * Menu « À propos » : recherche de mises à jour via l'API publique de GitHub.
 * L'adresse du dépôt se renseigne dans NetworkSimulator.repositoryUrl (Globals.js).
 */

// Compare deux versions « 1.2.3 » (un éventuel préfixe « v » est ignoré). Retourne -1, 0 ou 1.
function compareVersions(a, b)
{
    var pa = String(a).replace(/^v/i, "").split(".");
    var pb = String(b).replace(/^v/i, "").split(".");
    var n = Math.max(pa.length, pb.length);
    for (var i = 0; i < n; i++)
    {
        var x = parseInt(pa[i], 10) || 0;
        var y = parseInt(pb[i], 10) || 0;
        if (x !== y)
        {
            return (x < y) ? -1 : 1;
        }
    }
    return 0;
}

// Extrait « propriétaire/dépôt » d'une URL GitHub, ou null si elle n'est pas valide
function parseRepository(url)
{
    var m = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(String(url || "").trim());
    return (m === null) ? null : {owner: m[1], name: m[2]};
}

function setUpdateStatus(statusId, kind, html)
{
    var el = document.getElementById(statusId);
    if (el !== null)
    {
        el.className = "ns-status" + (kind ? " ns-" + kind : "");
        el.innerHTML = html;
    }
}

// ---- Connexion GitHub (dépôt privé) -------------------------------------------------------------
// Le jeton d'accès personnel (« Personal access token ») est mémorisé uniquement dans le navigateur
// de cet ordinateur (localStorage) et n'est envoyé qu'à api.github.com.
var GITHUB_TOKEN_KEY = "networksimulator.githubtoken";

function getGithubToken()
{
    try { return window.localStorage.getItem(GITHUB_TOKEN_KEY) || ""; } catch (e) { return ""; }
}

function setGithubToken(token)
{
    try
    {
        if (token === "") { window.localStorage.removeItem(GITHUB_TOKEN_KEY); }
        else { window.localStorage.setItem(GITHUB_TOKEN_KEY, token); }
    }
    catch (e) {}
}

function githubHeaders(accept)
{
    var h = {"Accept": accept || "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"};
    var token = getGithubToken();
    if (token !== "")
    {
        h["Authorization"] = "Bearer " + token;
    }
    return h;
}

// Message adapté à l'erreur HTTP rencontrée (dépôt privé, jeton refusé, limite d'appels...)
function githubErrorMessage(status)
{
    var hasToken = (getGithubToken() !== "");
    if ((status === 401) || (status === 403 && hasToken))
    {
        return _("GitHub refused the access token (invalid, expired or without access to this repository).");
    }
    if (status === 404)
    {
        return hasToken ? _("Repository not found with this token. Check the token permissions (Contents: read).")
                        : _("Repository not found. If it is private, enter a GitHub token (menu About > GitHub connection).");
    }
    if (status === 403)
    {
        return _("GitHub request limit reached. Enter a GitHub token (menu About > GitHub connection) or try again later.");
    }
    return _("Could not check for updates.");
}

function checkForUpdates(statusId)
{
    var repo = parseRepository(NetworkSimulator.repositoryUrl);
    if (repo === null)
    {
        // Lien GitHub pas encore renseigné : aucune requête réseau n'est faite
        setUpdateStatus(statusId, "warn", escapeHTML(_("GitHub link not configured yet.")));
        return;
    }
    setUpdateStatus(statusId, "", escapeHTML(_("Checking...")));
    var base = "https://github.com/" + repo.owner + "/" + repo.name;
    var api = "https://api.github.com/repos/" + repo.owner + "/" + repo.name;
    var lastStatus = 0;

    function request(url, accept, asText)
    {
        return fetch(url, {headers: githubHeaders(accept)}).then(function(response)
        {
            if (!response.ok)
            {
                lastStatus = response.status;
                throw new Error("HTTP " + response.status);
            }
            return asText ? response.text() : response.json();
        });
    }

    // 1) dernière release ; 2) à défaut, dernière étiquette (tag) ; 3) à défaut, version du package.json de la branche main
    var step = request(api + "/releases/latest")
        .then(function(r) { return {version: String(r.tag_name || ""), link: String(r.html_url || base)}; })
        .catch(function()
        {
            return request(api + "/tags?per_page=30").then(function(tags)
            {
                var best = null;
                for (var i = 0; i < tags.length; i++)
                {
                    if ((best === null) || (compareVersions(tags[i].name, best) > 0))
                    {
                        best = String(tags[i].name);
                    }
                }
                if (best === null)
                {
                    throw new Error("no tag");
                }
                return {version: best, link: base + "/releases"};
            });
        })
        .catch(function()
        {
            // L'API « contents » fonctionne aussi pour un dépôt privé (avec jeton), contrairement à raw.githubusercontent.com
            return request(api + "/contents/package.json?ref=main", "application/vnd.github.raw+json", true).then(function(text)
            {
                var pkg = JSON.parse(text);
                lastStatus = 0;
                return {version: String(pkg.version || ""), link: base};
            });
        });

    step.then(function(latest)
        {
            if (!/^v?\d+(\.\d+)*$/.test(latest.version))
            {
                throw new Error("bad version");
            }
            if (compareVersions(latest.version, NetworkSimulator.version) > 0)
            {
                var msg = escapeHTML(_("New version available:") + " " + latest.version);
                if (latest.link.indexOf("https://github.com/") === 0)
                {
                    msg += " &mdash; <a href='" + escapeHTML(latest.link) + "' target='_blank' rel='noopener noreferrer'>" + escapeHTML(_("Download")) + "</a>";
                }
                msg += "<br/>" + escapeHTML(_("To replace the local files, use the button « Update local files »."));
                setUpdateStatus(statusId, "warn", msg);
            }
            else
            {
                setUpdateStatus(statusId, "ok", escapeHTML(_("You are up to date.")));
            }
        })
        .catch(function()
        {
            setUpdateStatus(statusId, "warn", escapeHTML(githubErrorMessage(lastStatus)));
        });
}

// ---- Fenêtre « Connexion GitHub » ------------------------------------------------------------
function closeGithubSettings()
{
    var w = uimanager.getWindow("divgithub");
    if (w) { w.dispose(); }
    removeBodyDiv('divbk');
}

function saveGithubToken()
{
    var input = document.getElementById("ghtoken");
    var token = (input ? input.value : "").trim();
    if ((token !== "") && !/^[A-Za-z0-9_\-]{20,255}$/.test(token))
    {
        setUpdateStatus("ns_gh_status", "warn", escapeHTML(_("This does not look like a GitHub token.")));
        return;
    }
    setGithubToken(token);
    setUpdateStatus("ns_gh_status", "ok", escapeHTML(token === "" ? _("Token removed from this browser.") : _("Token saved in this browser.")));
    if (input) { input.value = ""; input.placeholder = (token === "") ? "" : "••••••••••"; }
}

function testGithubConnection()
{
    var repo = parseRepository(NetworkSimulator.repositoryUrl);
    if (repo === null)
    {
        setUpdateStatus("ns_gh_status", "warn", escapeHTML(_("GitHub link not configured yet.")));
        return;
    }
    // Un jeton saisi mais pas encore enregistré est enregistré avant le test
    var input = document.getElementById("ghtoken");
    if (input && (input.value.trim() !== ""))
    {
        saveGithubToken();
    }
    setUpdateStatus("ns_gh_status", "", escapeHTML(_("Checking...")));
    fetch("https://api.github.com/repos/" + repo.owner + "/" + repo.name, {headers: githubHeaders()}).then(function(r)
    {
        if (!r.ok)
        {
            setUpdateStatus("ns_gh_status", "warn", escapeHTML(githubErrorMessage(r.status)));
            return null;
        }
        return r.json();
    }).then(function(info)
    {
        if (info)
        {
            setUpdateStatus("ns_gh_status", "ok", escapeHTML(_("Connection OK") + " : " + info.full_name + " (" + (info["private"] ? _("private repository") : _("public repository")) + ")"));
        }
    }).catch(function()
    {
        setUpdateStatus("ns_gh_status", "warn", escapeHTML(_("Could not reach GitHub.")));
    });
}

function openGithubSettings()
{
    if (uimanager.getWindow("divgithub"))
    {
        return;
    }
    var has = (getGithubToken() !== "");
    var html = '<p style="margin:0 0 8px;">' + escapeHTML(_("To update from a private GitHub repository, create a « fine-grained » personal access token (Repository: this repository, permission « Contents: Read-only ») and paste it here.")) + '</p>';
    html += '<p><label for="ghtoken">' + escapeHTML(_("GitHub token:")) + '</label> <input type="password" id="ghtoken" autocomplete="off" spellcheck="false" style="width:100%;box-sizing:border-box;" placeholder="' + (has ? "••••••••••" : "github_pat_...") + '" /></p>';
    html += '<p class="ns-hint" style="margin:0 0 6px;">' + escapeHTML(_("The token stays in this browser only and is sent only to api.github.com. For the update script (Mettre-a-jour), the token is requested once by the script itself.")) + '</p>';
    html += '<div class="ns-status" id="ns_gh_status" role="status" aria-live="polite"></div>';
    var controls = '<p>\
  <input type="button" value="' + _("Save") + '" onclick="saveGithubToken();" />\
  <input type="button" value="' + _("Test connection") + '" onclick="testGithubConnection();" />\
  <input type="button" value="' + _("Forget token") + '" onclick="document.getElementById(\'ghtoken\').value=\'\';saveGithubToken();" />\
  <input type="button" value="' + _("Close") + '" onclick="closeGithubSettings();" />\
  </p>';
    createBkDiv();
    var w = new UIWindow('divgithub', _('GitHub connection'), 520, 260, false, 1.0);
    w.setContent(html);
    w.setControls(controls);
    w.render();
}

// ---- Fenêtre « Mise à jour des fichiers locaux » ----------------------------------------------
function closeLocalUpdate()
{
    var w = uimanager.getWindow("divlocalupdate");
    if (w) { w.dispose(); }
    removeBodyDiv('divbk');
}

function openLocalUpdate()
{
    if (uimanager.getWindow("divlocalupdate"))
    {
        return;
    }
    var repo = parseRepository(NetworkSimulator.repositoryUrl);
    var zip = (repo === null) ? null : "https://github.com/" + repo.owner + "/" + repo.name + "/archive/refs/heads/main.zip";
    var html = '<p style="margin:0 0 8px;">' + escapeHTML(_("A web page cannot overwrite the files of the folder it is opened from. Replacing the local files is done by the update script provided in the simulator folder:")) + '</p>';
    html += '<ol style="margin:0 0 8px 18px;padding:0;">';
    html += '<li>' + escapeHTML(_("Close the simulator tab (your simulation is autosaved, and you can save it with the save icon).")) + '</li>';
    html += '<li>' + _("Windows: double-click") + ' <b>Mettre-a-jour.bat</b> &mdash; Linux / macOS: <b>./mettre-a-jour.sh</b></li>';
    html += '<li>' + escapeHTML(_("The script compares versions, backs up the current files in the _sauvegarde folder, downloads the GitHub version (with your token if the repository is private) and replaces the local files.")) + '</li>';
    html += '<li>' + escapeHTML(_("Reopen simulator.html (Ctrl+F5 to bypass the browser cache).")) + '</li></ol>';
    if (zip !== null)
    {
        html += '<p style="margin:0;">' + escapeHTML(_("Manual alternative:")) + ' <a href="' + escapeHTML(zip) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(_("download the zip of the latest version")) + '</a> ' + escapeHTML(_("(a private repository requires you to be signed in to GitHub in your browser).")) + '</p>';
    }
    var controls = '<p><input type="button" value="' + _("Close") + '" onclick="closeLocalUpdate();" /></p>';
    createBkDiv();
    var w = new UIWindow('divlocalupdate', _('Update local files'), 560, 300, false, 1.0);
    w.setContent(html);
    w.setControls(controls);
    w.render();
}
