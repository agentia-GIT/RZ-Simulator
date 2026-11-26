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

// Point d'apparition des nouveaux équipements : juste à gauche de la fenêtre des
// contrôles d'animation (coordonnées du canvas). Si la place est occupée, on continue
// vers la gauche, puis on passe à la ligne suivante.
// ---------------------------------------------------------------------------
// Sauvegarde automatique : le réseau est conservé dans le navigateur (localStorage)
// et rechargé au démarrage, pour ne plus rien perdre en rafraîchissant la page.
// ---------------------------------------------------------------------------
var AUTOSAVE_KEY = "networksimulator.autosave";
var lastAutosave = null;

function restoreAutosave()
{
    var raw = null;
    try
    {
        raw = window.localStorage.getItem(AUTOSAVE_KEY);
    }
    catch (e)
    {
        return;
    }
    if (raw === null)
    {
        lastAutosave = network.save();
        return;
    }
    try
    {
        network.load(JSON.parse(raw));
        lastAutosave = network.save();
    }
    catch (e)
    {
        // Données illisibles : on les écarte plutôt que de bloquer l'application
        try { window.localStorage.removeItem(AUTOSAVE_KEY); } catch (e2) {}
        network.load({version: 1, elements: [], links: []});
        lastAutosave = network.save();
    }
}

function autosaveNow()
{
    if (typeof network === "undefined" || network === null)
    {
        return;
    }
    var data = network.save();
    if (data === lastAutosave)
    {
        return;
    }
    try
    {
        window.localStorage.setItem(AUTOSAVE_KEY, data);
        lastAutosave = data;
    }
    catch (e)
    {
        // stockage plein ou interdit (navigation privée) : on réessaiera plus tard
    }
}

function startAutosave()
{
    window.setInterval(autosaveNow, 1500);
    window.addEventListener("pagehide", autosaveNow);
    window.addEventListener("beforeunload", autosaveNow);
    document.addEventListener("visibilitychange", function()
    {
        if (document.visibilityState === "hidden")
        {
            autosaveNow();
        }
    });
}

// Efface le réseau courant (et la sauvegarde automatique) après confirmation
function newNetwork()
{
    if (!window.confirm(_("Delete the current network and start a new one?")))
    {
        return;
    }
    network.load({version: 1, elements: [], links: []});
    autosaveNow();
}

function getSpawnPoint()
{
    var canvas = document.getElementById("simcanvas");
    var bbox = canvas.getBoundingClientRect();
    // pixels de l'écran -> coordonnées de la zone de travail (densité d'écran et zoom)
    var scale = (canvas.width / bbox.width) / network.getZoom();
    // Les objets apparaissent en haut à gauche de la zone visible, sous l'en-tête fixe
    var HEADER_BOTTOM = nsHeaderBottom() + 3;
    var canvasLeft = bbox.left + getPageScrollX();
    var canvasTop = bbox.top + getPageScrollY();
    var startX = (getPageScrollX() + nsLeftInset() + 140 - canvasLeft) * scale;
    var startY = (getPageScrollY() + HEADER_BOTTOM + 40 - canvasTop) * scale;
    startX = Math.max(10, startX);
    var STEP = 140;
    var maxX = Math.max(startX + STEP, (getPageScrollX() + document.documentElement.clientWidth - 120 - canvasLeft) * scale);
    var x = startX;
    var y = startY;
    for (var guard = 0; guard < 400; guard++)
    {
        // Zone libre = ni objet, ni groupe déplié, ni icône G (l'espace d'un groupe replié est libéré)
        if (network.isRectFree({x: x - 8, y: y - 8, w: STEP - 4, h: 150}))
        {
            break;
        }
        // Occupé : on se décale vers la droite, puis on passe à la ligne suivante au bord de la zone visible
        x += STEP;
        if (x > maxX)
        {
            x = startX;
            y += 140;
        }
    }
    return {x: x, y: y};
}

function newElement(type, pos) 
{
    var p = (pos && (typeof pos.x === "number")) ? pos : getSpawnPoint();
    var id = null;
    switch (type) 
    {
        case "host":
            id = network.createComputer(p.x, p.y);
            break;
        case "laptop":
            id = network.createLaptop(p.x, p.y);
            break;
        case "dns":
            id = network.createDNSServer(p.x, p.y);
            break;
        case "dhcp":
            id = network.createDHCPServer(p.x, p.y);
            break;
        case "web":
            id = network.createHTTPServer(p.x, p.y);
            break;
        case "switch":
        case "switch8":
            id = network.createSwitch(p.x, p.y, 8);
            break;
        case "switch16":
            id = network.createSwitch(p.x, p.y, 16);
            break;
        case "switch24":
            id = network.createSwitch(p.x, p.y, 24);
            break;
        case "switch48":
            id = network.createSwitch(p.x, p.y, 48);
            break;
        case "router":
            id = network.createRouter(p.x, p.y);
            break;
        case "firewall":
            id = network.createFirewall(p.x, p.y);
            break;
        case "printer":
            id = network.createPrinter(p.x, p.y);
            break;
        case "accesspoint":
            id = network.createAccessPoint(p.x, p.y);
            break;
        case "internet":
            id = network.createInternet(p.x, p.y);
            break;
    }
    // Déposé à la souris : l'objet est centré sous le pointeur
    if ((id !== null) && pos && (typeof pos.x === "number"))
    {
        var d = network.getElement(id).getDrawable();
        d.setPosition(Math.max(0, pos.x - (d.getCenterX() - d.getX())), Math.max(0, pos.y - (d.getCenterY() - d.getY())));
        network.clampToWorkArea([network.getElement(id)]);
        // Déposé sur d'autres objets ou groupes : ils sont poussés
        network.resolveCollisions([network.getElement(id)]);
    }
    return id;
}

function simulator(imgs) 
{
    images = imgs;
    var container = document.getElementById("simcontainer");
    var canvas = document.getElementById("simcanvas");
    
    // Taille initiale : la fenêtre ; ensuite le réseau ajuste la zone de travail selon les objets et le zoom
    var W = Math.max(1, Math.round(document.documentElement.clientWidth * window.devicePixelRatio));
    var H = Math.max(1, Math.round(document.documentElement.clientHeight * window.devicePixelRatio));
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = (W / window.devicePixelRatio) + "px";
    canvas.style.height = (H / window.devicePixelRatio) + "px";
    // « alpha: false » : le fond est entièrement repeint à chaque image, ce qui permet à
    // Firefox d'optimiser la composition. (L'option « antialias » n'existe pas pour un
    // contexte 2D ; elle était ignorée.)
    var ctx = canvas.getContext("2d", {alpha: false});
    
    // Langue : choix mémorisé ou langue du navigateur (toutes les langues sont déjà enregistrées)
    uitranslation.detectInitialLocale();
    document.documentElement.setAttribute("lang", uitranslation.getCurrent().split("_")[0]);

    // Précharge les polices du thème (le titre dessiné dans le canvas les utilise)
    if (document.fonts && document.fonts.load)
    {
        document.fonts.load("700 22px Manrope");
        document.fonts.load("italic 400 12px 'Open Sans'");
    }

    // Mode sombre mémorisé
    try { setDarkMode(window.localStorage.getItem(NS_DARK_KEY) === "1"); } catch (e) { setDarkMode(false); }
    multiselect = new MultiSelect();
    uimanager = new UIManager();

    network = new Network(images, ctx, W, H);
    network.init();
    
    if (NetworkSimulator.initialdata !== null)
    {
      network.load(NetworkSimulator.initialdata);
    }
    else
    {
      restoreAutosave();
    }
    startAutosave();

    // Zoom mémorisé et zoom à la molette (Ctrl + molette)
    try
    {
        var savedZoom = parseFloat(window.localStorage.getItem("networksimulator.zoom"));
        if (isFinite(savedZoom) && (savedZoom >= 0.25) && (savedZoom <= 4))
        {
            network.setZoom(savedZoom);
        }
    }
    catch (e) {}
    canvas.addEventListener("wheel", function(e)
    {
        if (e.ctrlKey)
        {
            e.preventDefault();
            if (e.deltaY < 0) { ZoomControls.zoomIn(); } else { ZoomControls.zoomOut(); }
        }
    }, {passive: false});

    createControlsWindow();
    installFileDrop();
    multiselect.init();
}

