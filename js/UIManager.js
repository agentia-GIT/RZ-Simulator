 /*
 * This file is part of the Education Network Simulator project and covered
 * by GPLv3 license. See full terms in the LICENSE file at the root folder
 * or at http://www.gnu.org/licenses/gpl-3.0.html.
 *
 * (c) 2015 Jorge García Ochoa de Aspuru
 * bardok@gmail.com
 *
 * Images are copyrighted by their respective authors and have been
 * downloaded from http://pixabay.com/
 *
 */

function createLinkAction()
{
    uimanager.createLinkAction();
}

function createBkDiv()
{
    var div = document.createElement("div");
    var w = document.body.scrollWidth;
    var h = document.body.scrollHeight;
    div.setAttribute('style', 'position:absolute;top:0;left:0;z-index:100;background-color:#000001;width:' + w + 'px;height:' + h + 'px;opacity:0.4;');
    div.setAttribute('id', 'divbk');
    document.body.appendChild(div);
}

function downloadViaLink(filename, text)
{
    var blob = new Blob([text], {type: "application/json;charset=utf-8"});
    var url = URL.createObjectURL(blob);
    var download = document.createElement("a");
    download.setAttribute('href', url);
    download.setAttribute('download', filename);
    // Firefox exige que le lien soit dans le document pour déclencher le téléchargement
    document.body.appendChild(download);
    download.click();
    document.body.removeChild(download);
    // Libération différée de l'URL (Firefox démarre le téléchargement de façon asynchrone)
    setTimeout(function() { URL.revokeObjectURL(url); }, 10000);
}

function saveNetwork()
{
    var filename = document.getElementById('filename').value.trim();
    if (filename === "")
    {
        filename = "network.json";
    }
    downloadViaLink(filename, network.save());
    cancelDownload();
}

function removeBodyDiv(name)
{
    var div = document.getElementById(name);
    if (div !== null)
    {
        div.parentNode.removeChild(div);
    }
}

function cancelUpload()
{
    uimanager.getWindow("divupload").dispose();
    removeBodyDiv('divbk');
}

function cancelDownload()
{
    uimanager.getWindow("divdownload").dispose();
    removeBodyDiv('divbk');
}

// Lit un fichier JSON (ou « var x = {...}; ») et remplace la simulation courante.
function loadNetworkFromFile(file)
{
    var reader = new FileReader();
    reader.onload = function(filedata) {
        try
        {
            // L'exemple fourni (examples/data01.json) est de la forme « var exampledata = {...}; » :
            // on accepte aussi ce format en retirant l'affectation JavaScript autour du JSON.
            var text = String(filedata.target.result)
                .replace(/^\uFEFF/, "")
                .replace(/^\s*var\s+[A-Za-z_$][\w$]*\s*=\s*/, "")
                .replace(/;\s*$/, "");
            network.load(JSON.parse(text));
        }
        catch (e)
        {
            alert(_("The file could not be loaded: ") + e.message);
        }
    };
    reader.onerror = function() {
        alert(_("The file could not be loaded: ") + (reader.error ? reader.error.name : ""));
    };
    reader.readAsText(file);
}

function confirmUpload()
{
    var fileinput = document.getElementById('uploaddata');
    var file = fileinput.files[0];
    if (!file)
    {
        // Aucun fichier choisi : on laisse la fenêtre ouverte
        alert(_("Please choose a file first."));
        return;
    }
    loadNetworkFromFile(file);
    uimanager.getWindow("divupload").dispose();
    removeBodyDiv('divbk');
}

// Glisser-déposer d'un fichier .json depuis le gestionnaire de fichiers sur la page : ouvre la simulation.
// Seuls les glissements de fichiers externes sont pris en compte (ceux du menu n'utilisent pas dataTransfer).
function installFileDrop()
{
    var depth = 0;

    function hasFiles(e)
    {
        var t = e.dataTransfer ? e.dataTransfer.types : null;
        if (!t)
        {
            return false;
        }
        for (var i = 0; i < t.length; i++)
        {
            if (t[i] === "Files")
            {
                return true;
            }
        }
        return false;
    }

    function showHint(on)
    {
        var el = document.getElementById("nsdropzone");
        if (on && (el === null))
        {
            el = document.createElement("div");
            el.id = "nsdropzone";
            el.className = "ns-dropzone";
            el.innerHTML = "<div>" + escapeHTML(_("Drop a .json file here to open it")) + "</div>";
            document.body.appendChild(el);
        }
        else if (!on && (el !== null))
        {
            el.parentNode.removeChild(el);
        }
    }

    document.addEventListener("dragenter", function(e) {
        if (hasFiles(e))
        {
            e.preventDefault();
            depth++;
            showHint(true);
        }
    });
    document.addEventListener("dragover", function(e) {
        if (hasFiles(e))
        {
            // Sans preventDefault, le navigateur ouvrirait le fichier à la place du simulateur
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
        }
    });
    document.addEventListener("dragleave", function(e) {
        if (hasFiles(e))
        {
            depth = Math.max(0, depth - 1);
            if (depth === 0)
            {
                showHint(false);
            }
        }
    });
    document.addEventListener("drop", function(e) {
        if (!hasFiles(e))
        {
            return;
        }
        e.preventDefault();
        depth = 0;
        showHint(false);
        var files = e.dataTransfer.files;
        if (!files || (files.length === 0))
        {
            return;
        }
        var file = files[0];
        if (!/\.json$/i.test(file.name) && (file.type !== "application/json"))
        {
            alert(_("Only .json files can be opened.") + " (" + file.name + ")");
            return;
        }
        if ((network.getElements().length > 0) && !window.confirm(_("Replace the current simulation with this file?") + "\n" + file.name))
        {
            return;
        }
        loadNetworkFromFile(file);
    });
}

function createUploadDiv()
{
    var div = document.createElement("div");
    var innerHTML = '<p><input type="file" id="uploaddata" name="uploaddata" accept=".json,application/json" /></p>';
    var controls = '<p>\
  <input type="button" id="upload" value="'+_("Upload")+'" onclick="confirmUpload();" />\
  <input type="button" id="cancel" value="'+_("Cancel")+'" onclick="cancelUpload();" />\
  </p>';
    var w = new UIWindow('divupload', _('Upload file'), 400, 150, false, 1.0);
    w.setContent(innerHTML);
    w.setControls(controls);
    w.render();
}

function createDownloadDiv()
{
    var div = document.createElement("div");
    var innerHTML = '<p><label for="filename">'+_("File name:")+'</label> <input type="text" id="filename" name="filename" value="network.json" /></p>';
    var controls = '<p>\
  <input type="button" id="upload" value="'+_("Save to file")+'" onclick="saveNetwork();" />\
  <input type="button" id="cancel" value="'+_("Cancel")+'" onclick="cancelDownload();" />\
  </p>';
    var w = new UIWindow('divdownload', _('Save file'), 400, 150, false, 1.0);
    w.setContent(innerHTML);
    w.setControls(controls);
    w.render();
}

function uploadClick()
{
    createBkDiv();
    createUploadDiv();
}

function downloadClick()
{
    createBkDiv();
    createDownloadDiv();
}

var UIManager = function()
{
    var STATE_NEUTRAL = 0; // Nada seleccionado, ningún menú visible
    var STATE_ELEMENT_SELECTED_MOUSE_DOWN = 1; //  Un elemento seleccionado, ningún menú visible, no hemos soltado el botón
    var STATE_ELEMENT_SELECTED_MOUSE_UP = 2; //  Un elemento seleccionado, ningún menú visible, hemos soltado el botón
    var STATE_LINE_SELECTED = 3; // Una línea seleccionada, ningún menú visible
    var STATE_DRAGGING = 4; // Un elemento seleccionado, arrastrándolo, ningún menú visible
    var STATE_CREATING_LINK = 5; // Un elemento seleccionado, moviendo, para hacer click en otro y crear un link, ningún menú visible
    var HEADER_HEIGHT = 56;
    var BURGER_X = 8;
    var BURGER_Y = 8;
    var BURGER_SIZE = 40;
    var STATE_MAIN_MENU_VISIBLE = 6; // Nada seleccionado, menú principal visible
    var STATE_ELEMENT_MENU_VISIBLE = 7; // Un elemento seleccionado, su menú visible
    var STATE_LINE_MENU_VISIBLE = 8; // Un enlace seleccionado, su menú visible

    var ACTION_MOUSE_DOWN = 0;
    var ACTION_MOUSE_UP = 1;
    var ACTION_MOUSE_MOVE = 2;
    var ACTION_MENU_OPTION_CLICKED = 3;
    var ACTION_SELECTED_ELEMENT_DELETED = 4;
    var ACTION_SELECTED_LINE_DELETED = 5;
    var ACTION_CREATE_LINK = 6;

    var menus = [];
    var clickables = [];
    var windows = [];
    var canvas = document.getElementById("simcanvas");
    var state = STATE_NEUTRAL;
    var mainmenu = null;
    var _self = this;
    var click_offset_x = 0;
    var click_offset_y = 0;
    var elemRect = null;
    var move_X = 0;
    var move_Y = 0;
    var dragMoved = false;

    // Prise RJ45 (créer un lien), infobulles et sortie d'un groupe au clic droit maintenu
    var RJ_SIZE = 20;
    var RJ_GAP = 5;
    var RJ_SPACE = 4;
    var hoverHost = null;
    var rightDrag = null;
    var suppressContext = false;
    var rjDown = false;
    var tipEl = null;
    var tipTimer = null;
    var tipText = null;
    var tipX = 0;
    var tipY = 0;

    function switchMainMenu(params)
    {
        if (mainmenu.getVisible())
        {
            // Le burger ferme aussi un menu épinglé (désépinglage)
            mainmenu.hide(true);
        }
        else
        {
            mainmenu.show();
        }
    }

    function init()
    {
        var canvas = document.getElementById("simcanvas");
        canvas.addEventListener("mousedown", mouseDownEvent, false);
        canvas.addEventListener("mouseup", mouseUpEvent, false);
        canvas.addEventListener("mousemove", mouseMoveEvent, false);
        canvas.addEventListener("contextmenu", contextMenuEvent, false);
        var bbox = canvas.getBoundingClientRect();

        createHeader();
        mainmenu = new UIMenu("Menu", 8 + bbox.left, HEADER_HEIGHT, true);
        mainmenu.setPinnable(true);

        // Gestion : sauvegarde et restauration du réseau
        var manage = mainmenu.addSection("Management", "manage");
        manage.addEntry("img/v3i/save.svg", "Save network", 'downloadClick();');
        manage.addEntry("img/v3i/upload.svg", "Restore network", 'uploadClick();');
        manage.addEntry("img/v3i/delete.svg", "New network", 'newNetwork();');
        manage.addInfo([["Auto-save", "Enabled"]]);

        // Bibliothèque d'objets : équipements à ajouter au réseau
        var library = mainmenu.addSection("Object library", "library");
        // Un sous-menu par type d'appareil
        var subPc = library.addSubSection("Computers", "img/v3i/computer.svg");
        subPc.addEntry("img/v3i/computer.svg", "Add Host", 'newElement("host");', false, "host");
        subPc.addEntry("img/v3i/laptop.svg", "Add laptop (Wi-Fi only)", 'newElement("laptop");', false, "laptop");
        var subServer = library.addSubSection("Servers", "img/v3i/server_dhcp.svg");
        subServer.addEntry("img/v3i/server_dhcp.svg", "Add DHCP server", 'newElement("dhcp");', false, "dhcp");
        subServer.addEntry("img/v3i/server_dns.svg", "Add DNS server", 'newElement("dns");', false, "dns");
        subServer.addEntry("img/v3i/server_web.svg", "Add web server", 'newElement("web");', false, "web");
        var subSwitch = library.addSubSection("Switches", "img/v3i/switch.svg");
        subSwitch.addEntry("img/v3i/switch.svg", "Add 8-port switch", 'newElement("switch8");', false, "switch8");
        subSwitch.addEntry("img/v3i/switch.svg", "Add 16-port switch", 'newElement("switch16");', false, "switch16");
        subSwitch.addEntry("img/v3i/switch.svg", "Add 24-port switch", 'newElement("switch24");', false, "switch24");
        subSwitch.addEntry("img/v3i/switch.svg", "Add 48-port switch", 'newElement("switch48");', false, "switch48");
        var subRouter = library.addSubSection("Routers", "img/v3i/router2.svg");
        subRouter.addEntry("img/v3i/router2.svg", "Add router", 'newElement("router");', false, "router");
        subRouter.addEntry("img/v3i/firewall.svg", "Add firewall", 'newElement("firewall");', false, "firewall");
        var subWifi = library.addSubSection("Wi-Fi", "img/v3i/accesspoint.svg");
        subWifi.addEntry("img/v3i/accesspoint.svg", "Add Wi-Fi access point", 'newElement("accesspoint");', false, "accesspoint");
        var subPrinter = library.addSubSection("Printers", "img/v3i/printer.svg");
        subPrinter.addEntry("img/v3i/printer.svg", "Add network printer", 'newElement("printer");', false, "printer");
        var subOther = library.addSubSection("Other", "img/v3i/cloud.svg");
        subOther.addEntry("img/v3i/cloud.svg", "Add Internet zone", 'newElement("internet");', false, "internet");

        // Sélection des langues (la liste est construite à partir des langues enregistrées)
        var languages = mainmenu.addSection("Languages", "language");
        var codes = uitranslation.getLocales().sort();
        for (var i = 0; i < codes.length; i++)
        {
            languages.addEntry(null, uitranslation.getLocaleName(codes[i]), 'uitranslation.selectLocale("' + codes[i] + '");', codes[i] === uitranslation.getCurrent());
        }

        // À propos : version et recherche de mises à jour
        var about = mainmenu.addSection("About", "about");
        about.addInfo([["Network Simulator", "v" + NetworkSimulator.version], ["License:", "GPLv3"]]);
        about.addButton("Check for updates", 'checkForUpdates("ns_update_status");', "ns_update_status");

        // Menu moderne : autre présentation des mêmes entrées (l'un ou l'autre, selon l'interrupteur)
        ModernMenu.init(mainmenu);
        about.addButton("Update local files", 'openLocalUpdate();', "ns_localupdate_status");
        _self.addMenu(mainmenu);
        // Menu épinglé lors d'une session précédente : on le rouvre
        if (mainmenu.loadPinned())
        {
            mainmenu.show();
        }

        var rect = new UIRectangle(switchMainMenu, null, mainmenu, BURGER_X, BURGER_Y, BURGER_SIZE, BURGER_SIZE, 10, true);
        _self.addClickable(rect);
    }

    // Élément cliquable sous le point (coordonnées du monde), ou null
    this.hitTest = function(X, Y)
    {
        return detectClick(X, Y);
    };

    // Annule toute sélection (équipement, lien, menus) et revient à l'état neutre
    this.deselectAll = function()
    {
        hideAllMenus();
        clearSelection();
        state = mainmenu.getVisible() ? STATE_MAIN_MENU_VISIBLE : STATE_NEUTRAL;
    };

    // Libère le canevas d'une zone du monde déjà occupée par le menu épinglé
    this.getMainMenu = function()
    {
        return mainmenu;
    };

    this.addWindow = function(w)
    {
        windows[w.getId()] = w;
    };

    this.getWindow = function(id)
    {
        return windows[id];
    };

    this.removeWindow = function(w)
    {
        delete windows[w.getId()];
    };

    // Simule un clic complet (appui + relâchement) aux coordonnées du monde
    this.click = function(X, Y)
    {
        dispatchEvent(X, Y, ACTION_MOUSE_DOWN);
        dispatchEvent(X, Y, ACTION_MOUSE_UP);
    };

    this.reset = function()
    {
        if (multiselect !== null)
        {
            multiselect.clear();
        }
        // Correction : on vide la vraie liste (variable locale) et pas une propriété
        // « this.clickables » sans effet, qui laissait des zones cliquables fantômes
        // après le chargement d'un fichier.
        hideAllMenus();
        clickables = [];
        elemRect = null;
        state = STATE_NEUTRAL;
        var rect = new UIRectangle(switchMainMenu, null, mainmenu, BURGER_X, BURGER_Y, BURGER_SIZE, BURGER_SIZE, 10, true);
        this.addClickable(rect);
    };

    function eventToWorld(event)
    {
        var cv = document.getElementById("simcanvas");
        var bb = cv.getBoundingClientRect();
        var zz = network.getZoom();
        return {x: (event.clientX - bb.left) * (cv.width / bb.width) / zz, y: (event.clientY - bb.top) * (cv.height / bb.height) / zz};
    }

    // Colonne de boutons sur le côté droit d'un objet : configuration (menu), lien (prise RJ45), diagnostic
    function btnRects(host)
    {
        var r = host.getDrawable().getRect();
        var kinds = ["menu", "link"];
        if (host.getConnectable().getIpMode() !== IPMODE_NOIP)
        {
            kinds.push("diag");
        }
        var n = kinds.length;
        var total = n * RJ_SIZE + (n - 1) * RJ_SPACE;
        var top = r.y + (r.height - total) / 2;
        // Colonne centrée sur l'objet : le bouton « lien » est toujours à mi-hauteur
        if (n === 2)
        {
            top = r.y + r.height / 2 - RJ_SIZE - RJ_SPACE / 2;
        }
        else
        {
            top = r.y + r.height / 2 - RJ_SIZE * 1.5 - RJ_SPACE;
        }
        var list = [];
        for (var i = 0; i < n; i++)
        {
            list.push({kind: kinds[i], x: r.x + r.width + RJ_GAP, y: top + i * (RJ_SIZE + RJ_SPACE), w: RJ_SIZE, h: RJ_SIZE});
        }
        return list;
    }

    function btnRect(host, kind)
    {
        var l = btnRects(host);
        for (var i = 0; i < l.length; i++)
        {
            if (l[i].kind === kind) { return l[i]; }
        }
        return null;
    }

    // Place la zone cliquable du menu (ancienne poignée en haut à droite) sur le bouton de configuration
    function placeElemRect()
    {
        var sel = network.getSelected();
        if ((elemRect !== null) && (sel instanceof Host))
        {
            var m = btnRect(sel, "menu");
            elemRect.X = m.x;
            elemRect.Y = m.y;
            elemRect.W = m.w;
            elemRect.H = m.h;
        }
    }

    // Équipements dont les boutons sont affichés : le sélectionné et celui qui est survolé
    function rjHosts()
    {
        var list = [];
        if ((state === STATE_CREATING_LINK) || (state === STATE_ELEMENT_SELECTED_MOUSE_DOWN) || (rightDrag !== null))
        {
            return list;
        }
        var sel = network.getSelected();
        if ((sel instanceof Host) && ((state === STATE_ELEMENT_SELECTED_MOUSE_UP) || (state === STATE_ELEMENT_MENU_VISIBLE)) && !network.isHostHidden(sel))
        {
            list.push(sel);
        }
        if ((hoverHost !== null) && (list.indexOf(hoverHost) < 0) && !network.isHostHidden(hoverHost))
        {
            list.push(hoverHost);
        }
        return list;
    }

    function btnAt(X, Y)
    {
        var list = rjHosts();
        for (var i = 0; i < list.length; i++)
        {
            var rects = btnRects(list[i]);
            for (var k = 0; k < rects.length; k++)
            {
                var r = rects[k];
                if ((X >= r.x - 2) && (X <= r.x + r.w + 2) && (Y >= r.y - 2) && (Y <= r.y + r.h + 2))
                {
                    return {host: list[i], kind: r.kind};
                }
            }
        }
        return null;
    }

    this.isOverRj45 = function(X, Y)
    {
        return btnAt(X, Y) !== null;
    };

    function selectHostForButton(host)
    {
        hideAllMenus();
        if (multiselect !== null)
        {
            multiselect.clear();
        }
        if (network.getSelected() !== host)
        {
            var r = host.getDrawable().getRect();
            _self.click(r.x + r.width / 2, r.y + r.height / 2);
        }
        return (network.getSelected() === host);
    }

    function buttonAction(b)
    {
        if (b.kind === "link")
        {
            startLinkFrom(b.host);
        }
        else if (b.kind === "menu")
        {
            var wasOpen = (network.getSelected() === b.host) && b.host.getMenu().getVisible();
            if (wasOpen)
            {
                hideAllMenus();
                state = STATE_ELEMENT_SELECTED_MOUSE_UP;
                return;
            }
            if (!selectHostForButton(b.host) || (elemRect === null))
            {
                return;
            }
            var menu = b.host.getMenu();
            if (menu !== null)
            {
                _self.click(elemRect.X + 3, elemRect.Y + 3);
                menu.setPos(elemRect.X + elemRect.W + 6, elemRect.Y);
                menu.clampToViewport();
            }
        }
        else if (b.kind === "diag")
        {
            if (selectHostForButton(b.host))
            {
                networkDiagnostics(b.host.id);
            }
        }
    }

    // Même action que « Créer un lien » du menu de l'objet
    function startLinkFrom(host)
    {
        hideAllMenus();
        if (multiselect !== null)
        {
            multiselect.clear();
        }
        if (network.getSelected() !== host)
        {
            var r = host.getDrawable().getRect();
            _self.click(r.x + r.width / 2, r.y + r.height / 2);
        }
        if ((network.getSelected() === host) && ((state === STATE_ELEMENT_SELECTED_MOUSE_UP) || (state === STATE_ELEMENT_MENU_VISIBLE)))
        {
            dispatchEvent(-1, -1, ACTION_CREATE_LINK);
        }
    }

    // ---- Saisie directe d'un nom sur le canevas (étiquette d'un objet ou d'un groupe)
    var inlineEl = null;

    this.closeInlineEdit = function()
    {
        if (inlineEl !== null)
        {
            var el = inlineEl;
            inlineEl = null;
            el.onblur = null;
            if (el.parentNode !== null)
            {
                el.parentNode.removeChild(el);
            }
        }
    };

    // rect : zone de l'étiquette (coordonnées du monde) ; commit(texte) est appelée à la validation
    this.inlineEdit = function(rect, text, commit)
    {
        _self.closeInlineEdit();
        hideTip();
        var cv = document.getElementById("simcanvas");
        var bb = cv.getBoundingClientRect();
        var k = (cv.width / bb.width);
        var z = network.getZoom();
        var f = z / k;                              // monde -> pixels de la page
        var input = document.createElement("input");
        input.type = "text";
        input.value = text;
        input.maxLength = 40;
        input.setAttribute("class", "ns-inline-edit");
        var w = Math.max(rect.w * f, 130);
        input.style.width = w + "px";
        input.style.height = Math.max(rect.h * f, 26) + "px";
        input.style.left = Math.round(bb.left + getPageScrollX() + (rect.x + rect.w / 2) * f - w / 2) + "px";
        input.style.top = Math.round(bb.top + getPageScrollY() + rect.y * f) + "px";
        input.style.fontSize = Math.max(12, Math.round(15 * f)) + "px";
        var finished = false;
        var finish = function(ok)
        {
            if (finished) { return; }
            finished = true;
            var value = input.value;
            _self.closeInlineEdit();
            if (ok && (value.trim() !== ""))
            {
                commit(value.trim());
            }
        };
        input.onkeydown = function(ev)
        {
            if (ev.key === "Enter") { finish(true); ev.preventDefault(); }
            else if (ev.key === "Escape") { finish(false); ev.preventDefault(); }
            ev.stopPropagation();
        };
        input.onmousedown = function(ev) { ev.stopPropagation(); };
        input.onblur = function() { finish(true); };
        document.body.appendChild(input);
        inlineEl = input;
        input.focus();
        input.select();
    };

    this.editHostName = function(host)
    {
        var r = host.getDrawable().getNameRect(document.getElementById("simcanvas").getContext("2d"));
        if (r === null) { return; }
        _self.inlineEdit(r, host.getName(), function(v) { host.setName(v); network.resolveCollisions([host]); });
    };

    this.editGroupName = function(name)
    {
        var r = network.getGroupNameRect(name);
        if (r === null) { return; }
        _self.inlineEdit(r, name, function(v) { network.renameGroup(name, v); });
    };

    // ---- Infobulles
    function hideTip()
    {
        if (tipTimer !== null)
        {
            clearTimeout(tipTimer);
            tipTimer = null;
        }
        tipText = null;
        if (tipEl !== null)
        {
            tipEl.style.display = "none";
        }
    }

    function placeTip()
    {
        if (tipEl === null)
        {
            return;
        }
        var w = tipEl.offsetWidth;
        var h = tipEl.offsetHeight;
        var x = Math.min(tipX + 16, window.innerWidth - w - 8);
        var y = tipY + 22;
        if (y + h > window.innerHeight - 8)
        {
            y = tipY - h - 12;
        }
        tipEl.style.left = Math.max(4, x) + "px";
        tipEl.style.top = Math.max(4, y) + "px";
    }

    function showTip()
    {
        tipTimer = null;
        if (tipText === null)
        {
            return;
        }
        if (tipEl === null)
        {
            tipEl = document.createElement("div");
            tipEl.setAttribute("class", "ns-tip");
            document.body.appendChild(tipEl);
        }
        tipEl.textContent = tipText;
        tipEl.style.display = "block";
        placeTip();
    }

    function wantTip(text, event)
    {
        tipX = event.clientX;
        tipY = event.clientY;
        if (text === null)
        {
            if (tipText !== null) { hideTip(); }
            return;
        }
        if (text === tipText)
        {
            if (tipEl !== null && tipEl.style.display === "block") { placeTip(); }
            return;
        }
        hideTip();
        tipText = text;
        tipTimer = setTimeout(showTip, 450);
    }

    function updateHover(event, p)
    {
        var cv = document.getElementById("simcanvas");
        if ((event.buttons !== 0) || (rightDrag !== null))
        {
            hoverHost = null;
            cv.style.cursor = "";
            wantTip(null, event);
            return;
        }
        var keep = false;
        if (hoverHost !== null)
        {
            var hr = hoverHost.getDrawable().getRect();
            var hb = btnRects(hoverHost);
            var topY = Math.min(hr.y, hb[0].y) - 2;
            var botY = Math.max(hr.y + hr.height, hb[hb.length - 1].y + RJ_SIZE) + 2;
            keep = (p.x >= hr.x - 2) && (p.x <= hr.x + hr.width + RJ_GAP + RJ_SIZE + 2) && (p.y >= topY) && (p.y <= botY) && !network.isHostHidden(hoverHost);
        }
        if (!keep)
        {
            var hit = detectClick(p.x, p.y);
            hoverHost = ((hit !== null) && (hit.getObject() instanceof Drawable)) ? hit.getObject().getOwner() : null;
        }
        var overBtn = btnAt(p.x, p.y);
        cv.style.cursor = (overBtn !== null) ? "pointer" : "";
        if (overBtn !== null)
        {
            wantTip((overBtn.kind === "menu") ? _("Configuration menu") : ((overBtn.kind === "diag") ? _("Network diagnostics") : _("Create Link")), event);
        }
        else if ((hoverHost !== null) && (hoverHost.getGroup() !== null) && (state !== STATE_CREATING_LINK))
        {
            wantTip(_("To take this object out of its group: hold the right mouse button and drag it outside the group"), event);
        }
        else
        {
            wantTip(null, event);
        }
    }

    // ---- Clic droit maintenu : sortir un objet de son groupe
    function rightDown(event)
    {
        rightDrag = null;
        hideTip();
        var p = eventToWorld(event);
        var hit = detectClick(p.x, p.y);
        if ((hit !== null) && (hit.getObject() instanceof Drawable))
        {
            var h = hit.getObject().getOwner();
            if ((h.getGroup() !== null) && !network.isHostHidden(h))
            {
                var d = h.getDrawable();
                rightDrag = {host: h, clientX: event.clientX, clientY: event.clientY, offX: p.x - d.getX(), offY: p.y - d.getY(), moved: false, pending: null};
            }
        }
    }

    function rightMove(event, p)
    {
        if ((event.buttons & 2) === 0)
        {
            rightDrag = null;
            network.setDragging(null);
            return false;
        }
        var dist = Math.abs(event.clientX - rightDrag.clientX) + Math.abs(event.clientY - rightDrag.clientY);
        if (!rightDrag.moved && (dist < 6))
        {
            return true;
        }
        var h = rightDrag.host;
        if (!rightDrag.moved)
        {
            rightDrag.moved = true;
            if (multiselect !== null)
            {
                multiselect.clear();
            }
            _self.deselectAll();
            // L'objet quitte son groupe dès qu'on le déplace ; s'il est relâché dans le cadre, il y retourne
            h.setGroup(null);
        }
        h.getDrawable().setPosition(Math.max(0, p.x - rightDrag.offX), Math.max(0, p.y - rightDrag.offY));
        network.clampToWorkArea([h]);
        network.setDragging([h]);
        return true;
    }

    function rightUp()
    {
        var rd = rightDrag;
        rightDrag = null;
        if (rd === null)
        {
            return;
        }
        if (rd.moved)
        {
            var h = rd.host;
            network.setDragging(null);
            network.dropIntoGroups([h]);
            network.clampToWorkArea([h]);
            network.resolveCollisions([h]);
            if (rd.pending === null)
            {
                // Windows : le menu contextuel arrive après le relâchement ; on l'ignore
                suppressContext = true;
                setTimeout(function() { suppressContext = false; }, 400);
            }
        }
        else if (rd.pending !== null)
        {
            openContextMenu(rd.pending);
        }
    }

    window.addEventListener("mouseup", function(event)
    {
        if ((event.button === 2) && (rightDrag !== null))
        {
            rightUp();
        }
        // Bouton relâché hors du canevas (ex. au-dessus de l'en-tête) pendant le déplacement d'un objet :
        // le déplacement doit se terminer, sinon l'objet resterait collé à la souris
        if ((event.button === 0) && (state === STATE_ELEMENT_SELECTED_MOUSE_DOWN) && (event.target !== document.getElementById("simcanvas")))
        {
            var pw = eventToWorld(event);
            dispatchEvent(pw.x, pw.y, ACTION_MOUSE_UP);
        }
    }, false);

    function mouseDownEvent(event)
    {
        hideTip();
        if (event.button === 2)
        {
            rightDown(event);
            return;
        }
        if (event.button !== 0)
        {
            return;
        }
        dragMoved = false;
        rjDown = false;
        var pw = eventToWorld(event);
        var btn = btnAt(pw.x, pw.y);
        if (btn !== null)
        {
            event.preventDefault();
            rjDown = true;
            buttonAction(btn);
            return;
        }
        var canvas = document.getElementById("simcanvas");
        // THANK_YOU: http://www.informit.com/articles/article.aspx?p=1903884&seqNum=6
        var bbox = canvas.getBoundingClientRect();
        var z = network.getZoom();
        var canvas_x = (event.clientX - bbox.left) * (canvas.width / bbox.width) / z;
        var canvas_y = (event.clientY - bbox.top) * (canvas.height / bbox.height) / z;

        dispatchEvent(canvas_x, canvas_y, ACTION_MOUSE_DOWN);
    }

    function mouseUpEvent(event)
    {
        if (event.button !== 0)
        {
            return;
        }
        if (rjDown)
        {
            rjDown = false;
            return;
        }
        var canvas = document.getElementById("simcanvas");
        // THANK_YOU: http://www.informit.com/articles/article.aspx?p=1903884&seqNum=6
        var bbox = canvas.getBoundingClientRect();
        var z = network.getZoom();
        var canvas_x = (event.clientX - bbox.left) * (canvas.width / bbox.width) / z;
        var canvas_y = (event.clientY - bbox.top) * (canvas.height / bbox.height) / z;

        dispatchEvent(canvas_x, canvas_y, ACTION_MOUSE_UP);
    }

    function mouseMoveEvent(event)
    {
        var canvas = document.getElementById("simcanvas");
        // THANK_YOU: http://www.informit.com/articles/article.aspx?p=1903884&seqNum=6
        var bbox = canvas.getBoundingClientRect();
        var z = network.getZoom();
        var canvas_x = (event.clientX - bbox.left) * (canvas.width / bbox.width) / z;
        var canvas_y = (event.clientY - bbox.top) * (canvas.height / bbox.height) / z;
        move_X = canvas_x;
        move_Y = canvas_y;
        if ((rightDrag !== null) && rightMove(event, {x: canvas_x, y: canvas_y}))
        {
            return;
        }
        updateHover(event, {x: canvas_x, y: canvas_y});
        // Pendant le déplacement d'un objet, on fait défiler la page quand on approche du bord de la fenêtre
        if (state === STATE_ELEMENT_SELECTED_MOUSE_DOWN)
        {
            var EDGE = 40;
            var STEP = 24;
            var dx = 0;
            var dy = 0;
            if (event.clientX > window.innerWidth - EDGE) { dx = STEP; }
            else if (event.clientX < EDGE) { dx = -STEP; }
            if (event.clientY > window.innerHeight - EDGE) { dy = STEP; }
            else if (event.clientY < EDGE + HEADER_HEIGHT) { dy = -STEP; }
            if ((dx !== 0) || (dy !== 0))
            {
                window.scrollBy(dx, dy);
            }
        }

        dispatchEvent(canvas_x, canvas_y, ACTION_MOUSE_MOVE);
    }

    // Clic droit sur un équipement ou un lien : il est sélectionné et son menu (configuration et options)
    // s'ouvre à l'endroit du clic.
    function contextMenuEvent(event)
    {
        if (suppressContext)
        {
            event.preventDefault();
            suppressContext = false;
            return;
        }
        if ((rightDrag !== null) && ((event.buttons & 2) !== 0))
        {
            // Linux / Mac : le menu contextuel arrive dès l'appui ; on attend de voir si c'est un glissement
            event.preventDefault();
            rightDrag.pending = {clientX: event.clientX, clientY: event.clientY, preventDefault: function() {}};
            return;
        }
        openContextMenu(event);
    }

    function openContextMenu(event)
    {
        var canvas = document.getElementById("simcanvas");
        var bbox = canvas.getBoundingClientRect();
        var z = network.getZoom();
        var X = (event.clientX - bbox.left) * (canvas.width / bbox.width) / z;
        var Y = (event.clientY - bbox.top) * (canvas.height / bbox.height) / z;
        var hit = detectClick(X, Y);
        if (state === STATE_CREATING_LINK)
        {
            return;
        }
        if (hit === null)
        {
            // Zone vide : menu des actions sur tous les objets (DHCP, DNS)
            event.preventDefault();
            _self.deselectAll();
            showCanvasMenu(event.clientX, event.clientY);
            return;
        }
        var obj = hit.getObject();
        var isHost = obj instanceof Drawable;
        if (!isHost && !(obj instanceof Link))
        {
            return;
        }
        event.preventDefault();
        if (isHost && (multiselect !== null))
        {
            multiselect.clear();
        }
        // Sélection comme un clic gauche, puis ouverture du menu par sa poignée
        _self.click(X, Y);
        if ((elemRect !== null) && (network.getSelected() !== null))
        {
            var menu = network.getSelected().getMenu();
            if (menu !== null)
            {
                _self.click(elemRect.X + 3, elemRect.Y + 3);
                menu.setPos(X, Y);
                menu.clampToViewport();
            }
        }
    }

    function hideAllMenus()
    {

        for (var id in menus)
        {
            if (menus[id].getVisible())
            {
                menus[id].hide();
            }
        }
    }

    function updateOffsets(drawable, X, Y)
    {
        var rect = drawable.getRect();
        click_offset_x = X - rect.x;
        click_offset_y = Y - rect.y;
    }

    function switchSelectedMenu(menu)
    {
        if (menu.getVisible())
        {
            menu.hide();
        }
        else
        {
            menu.show();
        }
    }

    // Retire le rectangle « poignée de menu » de la sélection précédente (s'il existe)
    function releaseElemRect()
    {
        if (elemRect !== null)
        {
            _self.removeClickable(elemRect);
            elemRect = null;
        }
    }

    function selectElement(e)
    {
        releaseElemRect();
        var previous = network.getSelected();
        if ((previous !== null) && (previous instanceof Host))
        {
            previous.getDrawable().deleteObserver(_self);
        }
        network.setSelected(e);
        e.getDrawable().addObserver(_self);
        // Crear el rectángulo de despliegue de menú
        var rect = e.getDrawable().getRect();
        elemRect = new UIRectangle(switchSelectedMenu, e.getMenu(), _self, rect.x + rect.width - 10, rect.y, 10, 10, 50);
        _self.addClickable(elemRect);
        placeElemRect();
    }

    function selectLink(l)
    {
        releaseElemRect();
        var previous = network.getSelected();
        if ((previous !== null) && (previous instanceof Host))
        {
            previous.getDrawable().deleteObserver(_self);
        }
        network.setSelected(l);
        var vertices = l.getCenter();
        elemRect = new UIRectangle(switchSelectedMenu, l.getMenu(), _self, vertices.x - 5, vertices.y - 5, 10, 10, 50);
        l.getMenu().setPos(vertices.x + 5, vertices.y - 5);
        _self.addClickable(elemRect);
    }

    this.drawableChanged = function()
    {
        // Seul un équipement (Host) a un Drawable ; un lien sélectionné n'en a pas
        if ((network.getSelected() instanceof Host) && (elemRect !== null))
        {
            placeElemRect();
        }
    };

    function unselectElement(e)
    {
        if (e !== null)
        {
            if (e.getMenu().getVisible())
            {
                e.getMenu().hide();
            }
            // Correction : l'observateur était retiré uniquement si le menu était visible,
            // ce qui accumulait des observateurs à chaque sélection.
            e.getDrawable().deleteObserver(_self);
        }
        releaseElemRect();
        network.setSelected(null);
    }

    function unselectLine(e)
    {
        // Correction : la poignée de menu du lien restait dans les zones cliquables
        releaseElemRect();
        network.setSelected(null);
    }

    // Annule la sélection courante (équipement ou lien) en libérant tout ce qui lui était associé
    function clearSelection()
    {
        var current = network.getSelected();
        if ((current !== null) && (current instanceof Host))
        {
            current.getDrawable().deleteObserver(_self);
        }
        releaseElemRect();
        network.setSelected(null);
    }

    function dispatchEvent(X, Y, action)
    {
        switch (state)
        {
            case STATE_NEUTRAL:
                switch (action)
                {
                    case ACTION_MOUSE_DOWN:
                        var clicked = detectClick(X, Y);
                        if (clicked !== null)
                        {
                            if (clicked.getObject() === mainmenu)
                            {
                                // Ocultar todos los demás menús
                                hideAllMenus();
                                // Main menu visible
                                clicked.performAction();
                                // Nuevo estado
                                state = mainmenu.getVisible() ? STATE_MAIN_MENU_VISIBLE : STATE_NEUTRAL;
                            }
                            else if (clicked.getObject() instanceof Drawable)
                            {
                                // Actualizar los offsets para mover el objeto
                                updateOffsets(clicked.getObject(), X, Y);
                                // Ocultar todos los menús
                                hideAllMenus();
                                // Seleccionado el owner
                                selectElement(clicked.getObject().getOwner());
                                // Nuevo estado
                                state = STATE_ELEMENT_SELECTED_MOUSE_DOWN;
                            }
                            else if (clicked.getObject() instanceof Link)
                            {
                                // Ocultar los menus
                                hideAllMenus();
                                selectLink(clicked.getObject());
                                state = STATE_LINE_SELECTED;
                            }
                        }
                        break;
                }
                break;
            case STATE_MAIN_MENU_VISIBLE:
                switch (action)
                {
                    case ACTION_MOUSE_DOWN:
                        var clicked = detectClick(X, Y);
                        if (clicked !== null)
                        {
                            if (clicked.getObject() === mainmenu)
                            {
                                // Main menu oculto
                                clicked.performAction();
                                // Nuevo estado
                                state = STATE_NEUTRAL;
                            }
                            else if (clicked.getObject() instanceof Drawable)
                            {
                                // Actualizar los offsets para mover el objeto
                                updateOffsets(clicked.getObject(), X, Y);
                                // Ocultar el menú principal
                                mainmenu.hide();
                                // Seleccionado el owner
                                selectElement(clicked.getObject().getOwner());
                                // Nuevo estado
                                state = STATE_ELEMENT_SELECTED_MOUSE_DOWN;
                            }
                            else if (clicked.getObject() instanceof Link)
                            {
                                // Ocultar los menus
                                hideAllMenus();
                                selectLink(clicked.getObject());
                                state = STATE_LINE_SELECTED;
                            }
                        }
                        else
                        {
                            // Main menu oculto
                            mainmenu.hide();
                            // Nuevo estado
                            state = STATE_NEUTRAL;
                        }
                        break;
                    case ACTION_MENU_OPTION_CLICKED:
                        // Main menu oculto
                        mainmenu.hide();
                        // Nuevo estado
                        state = STATE_NEUTRAL;
                        break;
                }
                break;
            case STATE_ELEMENT_SELECTED_MOUSE_DOWN:
                switch (action)
                {
                    case ACTION_MOUSE_UP:
                        // Objet lâché dans le cadre d'un autre groupe : il prend le nom de ce groupe
                        if (dragMoved && (network.getSelected() instanceof Host))
                        {
                            network.dropIntoGroups([network.getSelected()]);
                            network.resolveCollisions([network.getSelected()]);
                        }
                        dragMoved = false;
                        state = STATE_ELEMENT_SELECTED_MOUSE_UP;
                        break;
                    case ACTION_MOUSE_MOVE:
                        network.getSelected().getDrawable().setPosition(Math.max(0, X - click_offset_x), Math.max(0, Y - click_offset_y));
                        // Jamais sous l'en-tête : l'objet et son étiquette restent attrapables
                        network.clampToWorkArea([network.getSelected()]);
                        dragMoved = true;
                        network.setDragging([network.getSelected()]);
                        break;
                }
                break;
            case STATE_ELEMENT_SELECTED_MOUSE_UP:
                switch (action)
                {
                    case ACTION_MOUSE_DOWN:
                        var clicked = detectClick(X, Y);
                        if (clicked !== null)
                        {
                            if (clicked.getObject() === mainmenu)
                            {
                                // Ocultar todos los demás menús
                                hideAllMenus();
                                // Main menu visible
                                clicked.performAction();
                                // Nada seleccionado
                                clearSelection();
                                // Nuevo estado
                                state = mainmenu.getVisible() ? STATE_MAIN_MENU_VISIBLE : STATE_NEUTRAL;
                            }
                            else if (clicked.getObject() instanceof Drawable)
                            {
                                // Ocultar todos los menús
                                hideAllMenus();
                                // Seleccionado el owner
                                unselectElement(network.getSelected());
                                selectElement(clicked.getObject().getOwner());
                                // Nuevo estado
                                state = STATE_ELEMENT_SELECTED_MOUSE_DOWN;
                            }
                            else if (clicked.getObject() instanceof UIManager)
                            {
                                clicked.performAction();
                                // Nuevo estado
                                state = STATE_ELEMENT_MENU_VISIBLE;
                            }
                            else if (clicked.getObject() instanceof Link)
                            {
                                // Ocultar los menus
                                hideAllMenus();
                                selectLink(clicked.getObject());
                                state = STATE_LINE_SELECTED;
                            }
                        }
                        else
                        {
                            // Nada seleccionado
                            clearSelection();
                            // Nuevo estado
                            state = STATE_NEUTRAL;
                        }
                        break;
                    case ACTION_CREATE_LINK:
                        hideAllMenus();
                        state = STATE_CREATING_LINK;
                        break;
                }
                break;
            case STATE_LINE_SELECTED:
                switch (action)
                {
                    case ACTION_MOUSE_DOWN:
                        var clicked = detectClick(X, Y);
                        if (clicked !== null)
                        {
                            if (clicked.getObject() === mainmenu)
                            {
                                // Ocultar todos los demás menús
                                hideAllMenus();
                                // Main menu visible
                                clicked.performAction();
                                // Nada seleccionado
                                clearSelection();
                                // Nuevo estado
                                state = mainmenu.getVisible() ? STATE_MAIN_MENU_VISIBLE : STATE_NEUTRAL;
                            }
                            else if (clicked.getObject() instanceof Drawable)
                            {
                                // Ocultar todos los menús
                                hideAllMenus();
                                // Seleccionado el owner
                                unselectLine(network.getSelected());
                                selectElement(clicked.getObject().getOwner());
                                // Nuevo estado
                                state = STATE_ELEMENT_SELECTED_MOUSE_DOWN;
                            }
                            else if (clicked.getObject() instanceof UIManager)
                            {
                                clicked.performAction();
                                // Nuevo estado
                                state = STATE_LINE_MENU_VISIBLE;
                            }
                            else if (clicked.getObject() instanceof Link)
                            {
                                // Ocultar los menus
                                hideAllMenus();
                                selectLink(clicked.getObject());
                                state = STATE_LINE_SELECTED;
                            }
                        }
                        else
                        {
                            // Nada seleccionado
                            clearSelection();
                            // Nuevo estado
                            state = STATE_NEUTRAL;
                        }
                        break;
                }
                break;
            case STATE_LINE_MENU_VISIBLE:
                switch (action)
                {
                    case ACTION_MOUSE_DOWN:
                        var clicked = detectClick(X, Y);
                        if (clicked !== null)
                        {
                            if (clicked.getObject() === mainmenu)
                            {
                                // Ocultar todos los demás menús
                                hideAllMenus();
                                // Main menu visible
                                clicked.performAction();
                                // Nada seleccionado
                                clearSelection();
                                // Nuevo estado
                                state = mainmenu.getVisible() ? STATE_MAIN_MENU_VISIBLE : STATE_NEUTRAL;
                            }
                            else if (clicked.getObject() instanceof Drawable)
                            {
                                // Ocultar todos los menús
                                hideAllMenus();
                                // Seleccionado el owner
                                unselectLine(network.getSelected());
                                selectElement(clicked.getObject().getOwner());
                                // Nuevo estado
                                state = STATE_ELEMENT_SELECTED_MOUSE_DOWN;
                            }
                            else if (clicked.getObject() instanceof UIManager)
                            {
                                clicked.performAction();
                                // Nuevo estado
                                state = STATE_LINE_SELECTED;
                            }
                            else if (clicked.getObject() instanceof Link)
                            {
                                // Ocultar los menus
                                hideAllMenus();
                                selectLink(clicked.getObject());
                                state = STATE_LINE_SELECTED;
                            }
                        }
                        else
                        {
                            hideAllMenus();
                            // Nada seleccionado
                            unselectLine(network.getSelected());
                            // Nuevo estado
                            state = STATE_NEUTRAL;
                        }
                        break;
                    case ACTION_SELECTED_LINE_DELETED:
                        // Menu oculto
                        hideAllMenus();
                        unselectLine(network.getSelected());
                        // Nuevo estado
                        state = STATE_NEUTRAL;
                        break;
                }
                break;
            case STATE_ELEMENT_MENU_VISIBLE:
                switch (action)
                {
                    case ACTION_MOUSE_DOWN:
                        var clicked = detectClick(X, Y);
                        if (clicked !== null)
                        {
                            if (clicked.getObject() === mainmenu)
                            {
                                // Ocultar todos los demás menús
                                hideAllMenus();
                                // Main menu visible
                                clicked.performAction();
                                // Nada seleccionado
                                clearSelection();
                                // Nuevo estado
                                state = mainmenu.getVisible() ? STATE_MAIN_MENU_VISIBLE : STATE_NEUTRAL;
                            }
                            else if (clicked.getObject() instanceof Drawable)
                            {
                                // Ocultar todos los menús
                                hideAllMenus();
                                // Seleccionado el owner
                                unselectElement(network.getSelected());
                                selectElement(clicked.getObject().getOwner());
                                // Nuevo estado
                                state = STATE_ELEMENT_SELECTED_MOUSE_DOWN;
                            }
                            else if (clicked.getObject() instanceof UIManager)
                            {
                                clicked.performAction();
                                // Nuevo estado
                                state = STATE_ELEMENT_MENU_VISIBLE;
                            }
                            else if (clicked.getObject() instanceof Link)
                            {
                                // Ocultar los menus
                                hideAllMenus();
                                selectLink(clicked.getObject());
                                state = STATE_LINE_SELECTED;
                            }
                        }
                        else
                        {
                            unselectElement(network.getSelected());
                            // Main menu oculto
                            hideAllMenus();
                            // Nuevo estado
                            state = STATE_NEUTRAL;
                        }
                        break;
                    case ACTION_MENU_OPTION_CLICKED:
                        // Menu oculto
                        hideAllMenus();
                        // Nuevo estado
                        state = STATE_ELEMENT_SELECTED_MOUSE_UP;
                        break;
                    case ACTION_SELECTED_ELEMENT_DELETED:
                        // Menu oculto
                        hideAllMenus();
                        unselectElement(network.getSelected());
                        // Nuevo estado
                        state = STATE_NEUTRAL;
                        break;
                    case ACTION_CREATE_LINK:
                        hideAllMenus();
                        state = STATE_CREATING_LINK;
                        break;
                }
                break;
            case STATE_CREATING_LINK:
                switch (action)
                {
                    case ACTION_MOUSE_DOWN:
                        var clicked = detectClick(X, Y);
                        if (clicked !== null)
                        {
                            if (clicked.getObject() instanceof Drawable)
                            {
                                // Ocultar todos los menús
                                hideAllMenus();
                                // Crear el link
                                selectLinkConnectors(network.getSelected().id, clicked.getObject().getOwner().id);
                                state = STATE_ELEMENT_SELECTED_MOUSE_UP;
                            }
                        }
                        else
                        {
                            hideAllMenus();
                            // Nuevo estado
                            state = STATE_ELEMENT_SELECTED_MOUSE_UP;
                        }
                        break;
                }
                break;
        }
    }

    this.menuOptionClicked = function()
    {
        dispatchEvent(-1, -1, ACTION_MENU_OPTION_CLICKED);
    };

    this.selectedElementDeleted = function()
    {
        dispatchEvent(-1, -1, ACTION_SELECTED_ELEMENT_DELETED);
    };

    this.selectedLineDeleted = function()
    {
        dispatchEvent(-1, -1, ACTION_SELECTED_LINE_DELETED);
    };

    this.createLinkAction = function()
    {
        dispatchEvent(-1, -1, ACTION_CREATE_LINK);
    };

    function detectClick(X, Y)
    {
        var clicked = null;

        for (var i = 0; i < clickables.length; i++)
        {
            // La poignée de menu d'une sélection ne doit pas répondre s'il n'y a plus de sélection
            if ((clickables[i] === elemRect) && (network.getSelected() === null))
            {
                continue;
            }
            // Équipements d'un groupe replié (et liens vers eux) : cachés, donc non cliquables
            var target = (typeof clickables[i].getObject === "function") ? clickables[i].getObject() : null;
            if ((target instanceof Drawable) && network.isHostHidden(target.getOwner()))
            {
                continue;
            }
            if ((target instanceof Link) && network.isLinkTouchingCollapsed(target))
            {
                continue;
            }
            if (clickables[i].isInCoords(X, Y))
            {
                if ((clicked === null) || (clickables[i].Z > clicked.Z))
                {
                    clicked = clickables[i];
                }
            }
        }

        return clicked;
    }

    this.addMenu = function(menu)
    {
        menus[menu.getId()] = menu;
    };

    this.deleteMenu = function(menu)
    {
        menus[menu.getId()].dispose();
        delete menus[menu.getId()];
    };

    this.getMenu = function(id)
    {
        return menus[id];
    };

    this.addClickable = function(c)
    {
        clickables.push(c);
    };

    this.removeClickable = function(c)
    {
        // Correction : indexOf renvoie -1 si absent, et splice(-1, 1) supprimait
        // alors le dernier élément de la liste (une zone cliquable sans rapport).
        var index = clickables.indexOf(c);
        if (index >= 0)
        {
            clickables.splice(index, 1);
        }
    };

    // En-tête (style v3i : fond blanc, filet bleu) : élément HTML fixe, indépendant du zoom et du défilement
    var headerEl = null;
    var headerSubEl = null;
    var burgerEl = null;
    var lastSub = null;

    function createHeader()
    {
        if (document.getElementById("nsheader") !== null)
        {
            return;
        }
        headerEl = document.createElement("div");
        headerEl.setAttribute("id", "nsheader");
        burgerEl = document.createElement("button");
        burgerEl.setAttribute("id", "nsburger");
        burgerEl.setAttribute("type", "button");
        burgerEl.setAttribute("aria-label", "Menu");
        burgerEl.innerHTML = "<span></span><span></span><span></span>";
        burgerEl.addEventListener("click", function() { _self.burgerClicked(); });
        var box = document.createElement("div");
        box.setAttribute("class", "ns-hd-box");
        var title = document.createElement("div");
        title.setAttribute("class", "ns-hd-title");
        title.textContent = "Network Simulator";
        headerSubEl = document.createElement("div");
        headerSubEl.setAttribute("class", "ns-hd-sub");
        box.appendChild(title);
        box.appendChild(headerSubEl);
        headerEl.appendChild(burgerEl);
        headerEl.appendChild(box);
        document.body.appendChild(headerEl);
    }

    // Un clic sur le burger = appui + relâchement sur la zone du burger (même chemin que l'ancien clic canvas)
    this.burgerClicked = function()
    {
        var dpr = window.devicePixelRatio || 1;
        var cx = (BURGER_X + BURGER_SIZE / 2) * dpr + getPageScrollX() * dpr;
        var cy = (BURGER_Y + BURGER_SIZE / 2) * dpr + getPageScrollY() * dpr;
        dispatchEvent(cx, cy, ACTION_MOUSE_DOWN);
        dispatchEvent(cx, cy, ACTION_MOUSE_UP);
    };

    this.updateHeader = function()
    {
        if (headerSubEl === null)
        {
            return;
        }
        var sub = _("Educational network simulator") + "  \u2022  v" + NetworkSimulator.version;
        if (sub !== lastSub)
        {
            headerSubEl.textContent = sub;
            lastSub = sub;
        }
        var open = (mainmenu !== null) && mainmenu.getVisible();
        burgerEl.className = open ? "ns-open" : "";
    };

    this.hideMenus = function()
    {
        hideAllMenus();
    };

    function renderSelected(ctx)
    {
        if (((state === STATE_ELEMENT_SELECTED_MOUSE_DOWN) || (state === STATE_ELEMENT_SELECTED_MOUSE_UP) || (state === STATE_ELEMENT_MENU_VISIBLE) || (state === STATE_CREATING_LINK))
            && (network.getSelected() instanceof Host) && (elemRect !== null))
        {
            var rect = network.getSelected().getDrawable().getRect();
            ctx.strokeStyle = "rgba(100,100,100,0.75)";
            ctx.lineWidth = 5;
            ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
        }
        else if (((state === STATE_LINE_SELECTED) || (state === STATE_LINE_MENU_VISIBLE)) && (network.getSelected() instanceof Link))
        {
            var pos = network.getSelected().getCenter();
            ctx.fillStyle = "rgba(255,255,255,0.75)";
            ctx.strokeStyle = "rgba(255,255,255,0.75)";
            ctx.fillRect(pos.x - 5, pos.y - 5, 10, 10);
            ctx.lineWidth = 2;
            ctx.strokeRect(pos.x - 5, pos.y - 5, 10, 10);
        }
    }

    function renderCreatingLink(ctx)
    {
        if ((state === STATE_CREATING_LINK) && (network.getSelected() instanceof Host))
        {
            var rect = network.getSelected().getDrawable().getRect();
            var x1 = rect.x + rect.width / 2;
            var y1 = rect.y + rect.height / 2;
            ctx.strokeStyle = "rgba(128,255,128,1.0)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(move_X, move_Y);
            ctx.stroke();

        }
    }

    function roundRectPath(ctx, x, y, w, h, r)
    {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function drawGear(ctx, cx, cy, col)
    {
        ctx.fillStyle = col;
        for (var t = 0; t < 8; t++)
        {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(t * Math.PI / 4);
            ctx.fillRect(-1.6, -7, 3.2, 4);
            ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, 4.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
    }

    function drawRj45(ctx, r, hot)
    {
        var bx = r.x + 4;
        var by = r.y + 5;
        ctx.fillStyle = "#0f4c75";
        ctx.fillRect(bx, by, 12, 11);
        ctx.fillStyle = hot ? "#e3f3ff" : "#ffffff";
        ctx.fillRect(bx + 3.5, by, 5, 3.5);
        ctx.fillStyle = "#f5b82e";
        for (var k = 0; k < 6; k++)
        {
            ctx.fillRect(bx + 1.4 + k * 1.75, by + 5, 1.05, 4.5);
        }
    }

    // Loupe avec une courbe de signal : diagnostic réseau
    function drawDiag(ctx, r, col)
    {
        var cx = r.x + 9;
        var cy = r.y + 9;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 5.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy + 4);
        ctx.lineTo(r.x + 16.5, r.y + 16.5);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 3.6, cy + 0.6);
        ctx.lineTo(cx - 1.6, cy + 0.6);
        ctx.lineTo(cx - 0.4, cy - 2.4);
        ctx.lineTo(cx + 1.2, cy + 2.4);
        ctx.lineTo(cx + 2.2, cy + 0.6);
        ctx.lineTo(cx + 3.6, cy + 0.6);
        ctx.stroke();
    }

    // Boutons sur le côté droit de l'objet : configuration, lien (prise RJ45), diagnostic réseau
    function renderRj45(ctx)
    {
        var list = rjHosts();
        for (var i = 0; i < list.length; i++)
        {
            var rects = btnRects(list[i]);
            for (var j = 0; j < rects.length; j++)
            {
                var r = rects[j];
                var hot = (move_X >= r.x) && (move_X <= r.x + r.w) && (move_Y >= r.y) && (move_Y <= r.y + r.h);
                var col = hot ? "#1b8bd9" : "#0f4c75";
                ctx.save();
                roundRectPath(ctx, r.x, r.y, r.w, r.h, 5);
                ctx.fillStyle = hot ? "#e3f3ff" : "rgba(255,255,255,0.95)";
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = col;
                ctx.stroke();
                if (r.kind === "menu")
                {
                    drawGear(ctx, r.x + 10, r.y + 10, col);
                }
                else if (r.kind === "link")
                {
                    drawRj45(ctx, r, hot);
                }
                else
                {
                    drawDiag(ctx, r, col);
                }
                ctx.restore();
            }
        }
    }

    this.render = function(ctx)
    {
        renderSelected(ctx);
        renderRj45(ctx);
        renderCreatingLink(ctx);
    };
    
    this.getMousePos = function()
    {
        return {X: move_X, Y: move_Y};
    };

    init();
};
