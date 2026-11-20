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

var AnimationControls =
{
    MSG_ADVANCE_PRE: 0,
    MSG_ADVANCE: 2,
    controlsWindow: null,
    setSpeed: function(multiplier)
    {
        this.MSG_ADVANCE *= multiplier;
        if (this.MSG_ADVANCE > 16)
        {
            this.MSG_ADVANCE = 16;
        }
        else if (this.MSG_ADVANCE < 0.125)
        {
            this.MSG_ADVANCE = 0.125;
        }
    },
    playPause: function()
    {
        var tmp = this.MSG_ADVANCE;
        this.MSG_ADVANCE = this.MSG_ADVANCE_PRE;
        this.MSG_ADVANCE_PRE = tmp;
    }
};

// Niveaux de zoom proposés par les boutons + / -
var ZOOM_LEVELS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];

var ZoomControls =
{
    zoomWindow: null,
    zoomIn: function()
    {
        var z = network.getZoom();
        for (var i = 0; i < ZOOM_LEVELS.length; i++)
        {
            if (ZOOM_LEVELS[i] > z + 0.001)
            {
                network.setZoom(ZOOM_LEVELS[i]);
                return;
            }
        }
    },
    zoomOut: function()
    {
        var z = network.getZoom();
        for (var i = ZOOM_LEVELS.length - 1; i >= 0; i--)
        {
            if (ZOOM_LEVELS[i] < z - 0.001)
            {
                network.setZoom(ZOOM_LEVELS[i]);
                return;
            }
        }
    },
    zoomReset: function()
    {
        network.setZoom(1);
    },
    refresh: function()
    {
        var el = document.getElementById("zoomvalue");
        if ((el !== null) && (typeof network !== "undefined") && (network !== null))
        {
            el.textContent = Math.round(network.getZoom() * 100) + " %";
        }
    }
};

// Les deux fenêtres de contrôle sont compactes, fixes à l'écran, de même hauteur, côte à côte
// et centrées en haut (sauf si l'utilisateur en a déplacé une).
var DarkControls =
{
    darkWindow: null,
    toggle: function(on)
    {
        setDarkMode(on);
    }
};

// Fenêtre « Fichier » : sauvegarde (téléchargement .json) et restauration (ouverture d'un .json)
var FileControls =
{
    fileWindow: null
};

// Interrupteur « menu moderne » : à côté du mode sombre
var ModernControls =
{
    modernWindow: null,
    toggle: function(on)
    {
        ModernMenu.setEnabled(on);
    }
};

var controlsLayoutBusy = false;
var HEADER_INNER_HEIGHT = 53; // hauteur utile de l'en-tête (56 px moins son filet inférieur)

// Les quatre fenêtres de contrôle sont dans l'en-tête, à droite du titre, côte à côte et centrées.
function positionControlWindows()
{
    var wins = [AnimationControls.controlsWindow, ZoomControls.zoomWindow, DarkControls.darkWindow, ModernControls.modernWindow, FileControls.fileWindow];
    var k;
    for (k = 0; k < wins.length; k++)
    {
        if ((wins[k] === null) || wins[k].wasMoved())
        {
            return;
        }
    }
    if (controlsLayoutBusy)
    {
        return;
    }
    controlsLayoutBusy = true;
    try
    {
        var GAP = 8;
        var sizes = wins.map(function(w) { return w.getSize(); });
        var total = GAP * (wins.length - 1);
        for (k = 0; k < sizes.length; k++)
        {
            total += sizes[k].w;
        }
        var vw = document.documentElement.clientWidth;
        // Ne recouvre jamais le titre
        var box = document.querySelector("#nsheader .ns-hd-box");
        var minLeft = (box !== null) ? Math.round(box.getBoundingClientRect().right + 24) : 4;
        var left = Math.round((vw - total) / 2);
        left = Math.max(minLeft, Math.min(left, vw - 8 - total));
        left = Math.max(minLeft, left);
        for (k = 0; k < wins.length; k++)
        {
            wins[k].setPos(left, Math.max(2, Math.round((HEADER_INNER_HEIGHT - sizes[k].h) / 2)));
            left += sizes[k].w + GAP;
        }
    }
    finally
    {
        controlsLayoutBusy = false;
    }
}

function createControlsWindow()
{
    var a = new UIWindow("controlswindow", "Animation", 200, 50, false, 1.0);
    AnimationControls.controlsWindow = a;
    a.setFixed(true);
    a.setCompact(true);
    a.setMinWidth(0);

    var controls = '<img src="img/v3i/minus.svg" alt="'+_("Slow")+'" title="'+_("Slow")+'" onclick="AnimationControls.setSpeed(0.5);" />';
    controls += '<img src="img/v3i/playpause.svg" alt="'+_("Play/Pause")+'" title="'+_("Play/Pause")+'" onclick="AnimationControls.playPause();" />';
    controls += '<img src="img/v3i/plus.svg" alt="'+_("Fast")+'" title="'+_("Fast")+'" onclick="AnimationControls.setSpeed(2);" />';
    a.setControls(controls);

    var z = new UIWindow("zoomwindow", "Zoom", 120, 50, false, 1.0);
    ZoomControls.zoomWindow = z;
    z.setFixed(true);
    z.setCompact(true);
    z.setMinWidth(0);
    var zc = '<img src="img/v3i/minus.svg" alt="'+_("Zoom out")+'" title="'+_("Zoom out")+'" onclick="ZoomControls.zoomOut();" />';
    zc += '<span id="zoomvalue" class="ns-zoomval" title="'+_("Reset zoom")+'" onclick="ZoomControls.zoomReset();" style="cursor:pointer;">100 %</span>';
    zc += '<img src="img/v3i/plus.svg" alt="'+_("Zoom in")+'" title="'+_("Zoom in")+'" onclick="ZoomControls.zoomIn();" />';
    z.setControls(zc);

    // Mode sombre : interrupteur à côté du zoom
    var d = new UIWindow("darkwindow", "Dark mode", 120, 50, false, 1.0);
    DarkControls.darkWindow = d;
    d.setFixed(true);
    d.setCompact(true);
    d.setMinWidth(0);
    var dc = '<label class="ns-switch" title="' + _("Dark mode") + '"><input type="checkbox" id="darkswitch" role="switch" aria-label="' + _("Dark mode") + '" onchange="DarkControls.toggle(this.checked);"' + (NSTheme.dark ? ' checked' : '') + ' /><span class="ns-slider"></span></label>';
    d.setControls(dc);

    // Menu moderne : interrupteur à côté du mode sombre (menu classique ou menu moderne)
    var mm = new UIWindow("modernwindow", "Modern menu", 120, 50, false, 1.0);
    ModernControls.modernWindow = mm;
    mm.setFixed(true);
    mm.setCompact(true);
    mm.setMinWidth(0);
    var mc = '<span class="ns-switchlabel">' + escapeHTML(_("Modern menu")) + '</span><label class="ns-switch" title="' + escapeHTML(_("Modern menu")) + '"><input type="checkbox" id="modernswitch" role="switch" aria-label="' + escapeHTML(_("Modern menu")) + '" onchange="ModernControls.toggle(this.checked);"' + (ModernMenu.isEnabled() ? ' checked' : '') + ' /><span class="ns-slider"></span></label>';
    mm.setControls(mc);

    // Sauvegarde / restauration : à droite du mode sombre
    var f = new UIWindow("filewindow", "File", 90, 50, false, 1.0);
    FileControls.fileWindow = f;
    f.setFixed(true);
    f.setCompact(true);
    f.setMinWidth(0);
    var fc = '<img id="ns_save_btn" src="img/v3i/save.svg" alt="' + _("Save") + '" title="' + _("Save the simulation to a file") + '" onclick="downloadClick();" />';
    fc += '<img id="ns_restore_btn" src="img/v3i/upload.svg" alt="' + _("Restore") + '" title="' + _("Restore a simulation from a file") + '" onclick="uploadClick();" />';
    f.setControls(fc);

    a.setLayoutHook(positionControlWindows);
    z.setLayoutHook(positionControlWindows);
    d.setLayoutHook(positionControlWindows);
    mm.setLayoutHook(positionControlWindows);
    f.setLayoutHook(positionControlWindows);
    a.render();
    z.render();
    d.render();
    mm.render();
    f.render();
    // Dans l'en-tête : sans barre de titre (style plat), voir « .ns-inheader » dans theme.css
    ["controlswindow", "zoomwindow", "darkwindow", "modernwindow", "filewindow"].forEach(function(id)
    {
        var el = document.getElementById(id);
        if (el !== null) { el.classList.add("ns-inheader"); }
    });
    ZoomControls.refresh();
    positionControlWindows();
    window.addEventListener("resize", positionControlWindows);
}
