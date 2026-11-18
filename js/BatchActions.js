/*
 * This file is part of the Education Network Simulator project and covered
 * by GPLv3 license. See full terms in the LICENSE file at the root folder
 * or at http://www.gnu.org/licenses/gpl-3.0.html.
 *
 * Menu du clic droit dans une zone vide + actions « sur tous les objets » :
 * demande d'informations DHCP et résolution DNS, exécutées l'une après l'autre.
 */

var BATCH_DELAY = 400;          // pause entre deux objets (ms), pour suivre les messages à l'écran
var BATCH_DOMAIN_KEY = "networksimulator.batchdomain";
var batchTimer = null;
var toastTimer = null;

// ---- Notification discrète en bas de l'écran ----------------------------------------------------
function nsToast(text, keepMs)
{
    var el = document.getElementById("nstoast");
    if (el === null)
    {
        el = document.createElement("div");
        el.id = "nstoast";
        el.className = "ns-toast";
        el.setAttribute("role", "status");
        el.setAttribute("aria-live", "polite");
        document.body.appendChild(el);
    }
    el.textContent = text;
    el.style.display = "block";
    if (toastTimer !== null)
    {
        window.clearTimeout(toastTimer);
        toastTimer = null;
    }
    if (keepMs)
    {
        toastTimer = window.setTimeout(function() { el.style.display = "none"; toastTimer = null; }, keepMs);
    }
}

// ---- Menu contextuel de la zone de travail -----------------------------------------------------
function hideCanvasMenu()
{
    var m = document.getElementById("nsctxmenu");
    if (m !== null)
    {
        m.parentNode.removeChild(m);
    }
}

function showCanvasMenu(clientX, clientY)
{
    hideCanvasMenu();
    var m = document.createElement("div");
    m.id = "nsctxmenu";
    m.className = "ns-menu ns-ctxmenu";
    m.setAttribute("role", "menu");
    m.innerHTML =
        "<a class='ns-item' href='#' role='menuitem' onclick='hideCanvasMenu();batchDhcpRequest();return false;'>" +
        "<img src='img/v3i/server_dhcp.svg' alt='' draggable='false' /><span>" + escapeHTML(_("Request DHCP info (all objects)")) + "</span></a>" +
        "<a class='ns-item' href='#' role='menuitem' onclick='hideCanvasMenu();batchDnsDialog();return false;'>" +
        "<img src='img/v3i/server_dns.svg' alt='' draggable='false' /><span>" + escapeHTML(_("DNS resolution (all objects)")) + "</span></a>";
    document.body.appendChild(m);
    // Reste entièrement visible
    var w = m.offsetWidth, h = m.offsetHeight;
    var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    m.style.left = Math.max(4, Math.min(clientX, vw - w - 4)) + "px";
    m.style.top = Math.max(4, Math.min(clientY, vh - h - 4)) + "px";
}

(function installCanvasMenuClosers()
{
    document.addEventListener("mousedown", function(e)
    {
        var m = document.getElementById("nsctxmenu");
        if ((m !== null) && !m.contains(e.target))
        {
            hideCanvasMenu();
        }
    }, true);
    document.addEventListener("keydown", function(e)
    {
        if (e.key === "Escape")
        {
            hideCanvasMenu();
        }
    });
    window.addEventListener("resize", hideCanvasMenu);
    window.addEventListener("wheel", hideCanvasMenu, {passive: true});
    window.addEventListener("blur", hideCanvasMenu);
})();

// ---- Exécution séquentielle ---------------------------------------------------------------------
// Ordre : de haut en bas puis de gauche à droite, pour un déroulement lisible à l'écran.
function batchSortedHosts()
{
    var list = network.getElements().slice();
    list.sort(function(a, b)
    {
        var da = a.getDrawable(), db = b.getDrawable();
        return (da.getY() - db.getY()) || (da.getX() - db.getX());
    });
    return list;
}

function runBatch(label, targets, action, skippedNote)
{
    if (batchTimer !== null)
    {
        window.clearTimeout(batchTimer);
        batchTimer = null;
    }
    var n = targets.length;
    if (n === 0)
    {
        nsToast(label + " : " + _("No object concerned.") + skippedNote, 4000);
        return;
    }
    var ids = targets.map(function(h) { return h.id; });
    var i = 0;
    function step()
    {
        if (i >= n)
        {
            batchTimer = null;
            nsToast(label + " : " + _("done") + " (" + n + ")" + skippedNote, 4000);
            return;
        }
        var h = network.getElement(ids[i]);
        i++;
        if (h)
        {
            nsToast(label + " " + i + "/" + n + " : " + h.getName());
            try { action(h); } catch (e) {}
        }
        batchTimer = window.setTimeout(step, BATCH_DELAY);
    }
    step();
}

function batchSkippedNote(count, reason)
{
    return (count > 0) ? " — " + count + " " + reason : "";
}

// Demande d'informations DHCP : tous les objets qui ont un client DHCP, sauf ceux configurés en IP fixe
// (un équipement en adresse fixe n'envoie pas de requête DHCP, et la réponse écraserait son adresse).
function batchDhcpRequest()
{
    var targets = [], fixed = 0;
    batchSortedHosts().forEach(function(h)
    {
        var app = h.getApp("DHCPClient");
        if (app === null) { return; }
        var ip = h.getConnectable().getIPInfo(app.getIfacepos());
        if ((ip.getIPv4() !== null) && ip.getStatic())
        {
            fixed++;
            return;
        }
        targets.push(h);
    });
    runBatch(_("DHCP request"), targets, function(h) { h.getApp("DHCPClient").requestInfo(); }, batchSkippedNote(fixed, _("with a fixed IP address, ignored")));
}

// Résolution DNS : tous les objets qui ont un client DNS, une adresse IP et un serveur DNS renseigné
function batchDnsDialog()
{
    if (uimanager.getWindow("divbatchdns"))
    {
        return;
    }
    var last = "";
    try { last = window.localStorage.getItem(BATCH_DOMAIN_KEY) || ""; } catch (e) {}
    if (last === "")
    {
        // Première utilisation : propose le premier domaine connu d'un serveur DNS du réseau
        var all = network.getElements();
        for (var i = 0; (i < all.length) && (last === ""); i++)
        {
            var dns = all[i].getApp("DNSServer");
            if (dns !== null)
            {
                var d = dns.save().dnstable;
                if (d && d.length > 0) { last = String(d[0].domain); }
            }
        }
    }
    var html = '<p style="margin:0 0 6px;"><label for="batchdomain">' + escapeHTML(_("Domain name to resolve:")) + '</label> <input type="text" id="batchdomain" value="' + escapeHTML(last) + '" spellcheck="false" autocomplete="off" /></p>';
    var controls = '<p><input type="button" value="' + _("Resolve") + '" onclick="batchDnsRun();" />' +
        ' <input type="button" value="' + _("Cancel") + '" onclick="batchDnsClose();" /></p>';
    createBkDiv();
    var w = new UIWindow("divbatchdns", _("DNS resolution (all objects)"), 460, 160, false, 1.0);
    w.setContent(html);
    w.setControls(controls);
    w.render();
    var input = document.getElementById("batchdomain");
    if (input)
    {
        input.focus();
        input.select();
        input.addEventListener("keydown", function(e) { if (e.key === "Enter") { batchDnsRun(); } });
    }
}

function batchDnsClose()
{
    var w = uimanager.getWindow("divbatchdns");
    if (w) { w.dispose(); }
    removeBodyDiv("divbk");
}

function batchDnsRun()
{
    var input = document.getElementById("batchdomain");
    var domain = (input ? input.value : "").trim();
    if (domain === "")
    {
        alert(_("Please enter a domain name."));
        return;
    }
    try { window.localStorage.setItem(BATCH_DOMAIN_KEY, domain); } catch (e) {}
    batchDnsClose();
    var targets = [], ignored = 0;
    batchSortedHosts().forEach(function(h)
    {
        var app = h.getApp("DNSClient");
        if (app === null) { return; }
        var ip = h.getConnectable().getIPInfo(app.getIfacepos());
        if ((ip.getIPv4() === null) || (ip.getDNS1() === null))
        {
            ignored++;
            return;
        }
        targets.push(h);
    });
    runBatch(_("DNS resolution") + " " + domain, targets, function(h) { h.getApp("DNSClient").DNSLookup(domain); }, batchSkippedNote(ignored, _("without IP address or DNS server, ignored")));
}
