/*
 * Menu moderne : une barre flottante arrondie sous les outils (zoom, mode sombre…), dont les
 * sections se déroulent vers le bas dans des cartes arrondies. Il reprend exactement les entrées du
 * menu classique (même contenu, mêmes actions, mêmes glisser-déposer) : l'un OU l'autre est affiché,
 * selon l'interrupteur de la barre d'outils.
 */

var NS_MODERN_KEY = "networksimulator.modernmenu.v2";   // v2 : le menu moderne est désormais le menu par défaut
var NS_MODERN_EXTRA = 36;   // hauteur réservée sous l'en-tête par la barre du menu moderne (px écran)

// Bas de la zone masquée par l'en-tête fixe (et par la barre du menu moderne quand elle est affichée), en px écran
function nsHeaderBottom()
{
    var extra = (document.body && document.body.classList.contains("ns-modern")) ? NS_MODERN_EXTRA : 0;
    return 56 + extra;
}

var ModernMenu =
{
    source: null,
    dockEl: null,
    openIndex: -1,
    enabled: false,

    icons:
    {
        manage: "<svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M5 3h12l3 3v15H5z'/><path d='M8 3v6h8V3M8 21v-7h8v7'/></svg>",
        library: "<svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M12 2l9 5v10l-9 5-9-5V7z'/><path d='M3 7l9 5 9-5M12 12v10'/></svg>",
        language: "<svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'><circle cx='12' cy='12' r='9'/><path d='M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'/></svg>",
        about: "<svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'><circle cx='12' cy='12' r='9'/><path d='M12 11v6M12 7.5v.5'/></svg>"
    },

    // Le menu classique fournit les sections ; la barre moderne en est une autre présentation
    init: function(menu)
    {
        ModernMenu.source = menu;
        var on = true;   // menu moderne par défaut
        try { var saved = window.localStorage.getItem(NS_MODERN_KEY); if (saved !== null) { on = (saved === "1"); } } catch (e) {}
        uitranslation.addObserver({localeChanged: function() { ModernMenu.rebuild(); }});
        document.addEventListener("mousedown", function(ev)
        {
            // Un clic en dehors de la barre referme la carte ouverte
            if ((ModernMenu.openIndex >= 0) && ModernMenu.dockEl && !ModernMenu.dockEl.contains(ev.target))
            {
                ModernMenu.closePanel();
            }
        }, true);
        document.addEventListener("keydown", function(ev)
        {
            if ((ev.key === "Escape") && (ModernMenu.openIndex >= 0)) { ModernMenu.closePanel(); }
        }, false);
        window.addEventListener("resize", function() { ModernMenu.placePanel(); });
        ModernMenu.setEnabled(on, true);
    },

    hideTimer: null,

    reveal: function()
    {
        if (ModernMenu.hideTimer !== null) { window.clearTimeout(ModernMenu.hideTimer); ModernMenu.hideTimer = null; }
        if (ModernMenu.dockEl !== null) { ModernMenu.dockEl.classList.remove("ns-md-peek"); }
    },

    // La barre remonte après un court moment d'inactivité (pas tant qu'une carte est ouverte ou survolée)
    scheduleHide: function()
    {
        if (ModernMenu.hideTimer !== null) { window.clearTimeout(ModernMenu.hideTimer); }
        ModernMenu.hideTimer = window.setTimeout(function()
        {
            ModernMenu.hideTimer = null;
            var d = ModernMenu.dockEl;
            if ((d === null) || (ModernMenu.openIndex >= 0)) { return; }
            if (d.matches(":hover") || d.contains(document.activeElement)) { return; }
            d.classList.add("ns-md-peek");
        }, 700);
    },

    isEnabled: function()
    {
        return ModernMenu.enabled;
    },

    // Bascule entre le menu classique et le menu moderne
    setEnabled: function(on, silent)
    {
        on = (on === true);
        ModernMenu.enabled = on;
        if (document.body)
        {
            if (on) { document.body.classList.add("ns-modern"); } else { document.body.classList.remove("ns-modern"); }
        }
        try { window.localStorage.setItem(NS_MODERN_KEY, on ? "1" : "0"); } catch (e) {}
        var box = document.getElementById("modernswitch");
        if (box !== null) { box.checked = on; }
        if (on)
        {
            // Le menu classique (et son épinglage) laisse la place
            if ((ModernMenu.source !== null) && ModernMenu.source.getVisible())
            {
                ModernMenu.source.hide(true);
            }
            if (typeof uimanager !== "undefined" && uimanager !== null) { uimanager.deselectAll(); }
            ModernMenu.rebuild();
            if (silent !== true && (typeof network !== "undefined") && (network !== null))
            {
                // Rien ne doit rester caché sous la barre du menu moderne
                network.fitToWorkArea();
            }
        }
        else
        {
            ModernMenu.closePanel();
            if (ModernMenu.dockEl !== null) { ModernMenu.dockEl.style.display = "none"; }
        }
        if (typeof positionControlWindows === "function") { positionControlWindows(); }
    },

    // Entrée de menu : mêmes actions que le menu classique (clic = ajout, glisser = dépôt sur la zone de travail)
    entryHtml: function(e)
    {
        var active = false;
        var m = /selectLocale\("([^"]+)"\)/.exec(e.js || "");
        if (m !== null) { active = (uitranslation.getCurrent() === m[1]); } else { active = e.active; }
        var drop = e.drop ? " draggable='false' data-ns-drop='" + e.drop + "' title='" + escapeHTML(_("Click to add, or drag onto the work area")) + "'" : "";
        var html = "<a class='ns-md-entry" + (active ? " ns-md-active" : "") + (e.drop ? " ns-md-tile" : "") + "' href='#'" + drop + " onclick='" + e.js + "ModernMenu.closePanel();return false;'>";
        if (e.img)
        {
            html += "<img src='" + escapeHTML(e.img) + "' alt='' draggable='false' />";
        }
        html += "<span>" + escapeHTML(_(e.text)) + "</span></a>";
        return html;
    },

    itemsHtml: function(items)
    {
        var html = "";
        for (var i = 0; i < items.length; i++)
        {
            var it = items[i];
            if (it.type === "entry")
            {
                html += ModernMenu.entryHtml(it);
            }
            else if (it.type === "info")
            {
                html += "<div class='ns-md-info'>";
                for (var l = 0; l < it.lines.length; l++)
                {
                    html += "<div><strong>" + escapeHTML(_(it.lines[l][0])) + "</strong> " + escapeHTML(it.lines[l][1]) + "</div>";
                }
                html += "</div>";
            }
            else if (it.type === "button")
            {
                html += "<div class='ns-md-action'><button type='button' class='ns-md-go' id='" + it.id + "_m' onclick='" + it.js.replace("\"" + it.statusId + "\"", "\"" + it.statusId + "_m\"") + "return false;'>" + escapeHTML(_(it.text)) + "</button></div>";
                html += "<div class='ns-status' id='" + it.statusId + "_m' role='status' aria-live='polite'></div>";
            }
        }
        return html;
    },

    // Description des cartes déroulantes à partir des sections du menu classique
    cards: function()
    {
        var cards = [];
        var secs = ModernMenu.source.getSections();
        for (var s = 0; s < secs.length; s++)
        {
            var sec = secs[s];
            var html = "";
            var wide = false;
            if (sec.icon === "library")
            {
                // Une colonne par type d'appareil : tout le matériel d'un coup d'œil
                wide = true;
                html += "<div class='ns-md-grid'>";
                for (var i = 0; i < sec.items.length; i++)
                {
                    var sub = sec.items[i];
                    if (sub.type !== "section") { continue; }
                    html += "<div class='ns-md-col'><div class='ns-md-coltitle'>" + escapeHTML(_(sub.text)) + "</div>" + ModernMenu.itemsHtml(sub.items) + "</div>";
                }
                html += "</div>";
                html += "<div class='ns-md-hint'>" + escapeHTML(_("Click to add, or drag onto the work area")) + "</div>";
            }
            else
            {
                html += "<div class='ns-md-list'>" + ModernMenu.itemsHtml(sec.items) + "</div>";
            }
            cards.push({title: sec.text, icon: sec.icon, html: html, wide: wide});
        }
        return cards;
    },

    rebuild: function()
    {
        if (!ModernMenu.enabled || (ModernMenu.source === null))
        {
            return;
        }
        if (ModernMenu.dockEl === null)
        {
            ModernMenu.dockEl = document.createElement("div");
            ModernMenu.dockEl.setAttribute("id", "nsmodern");
            ModernMenu.dockEl.setAttribute("class", "ns-modern-dock");
            ModernMenu.dockEl.setAttribute("role", "navigation");
            ModernMenu.dockEl.classList.add("ns-md-peek");
            // Barre à moitié cachée : elle glisse vers le bas quand on la survole ou qu'on la utilise,
            // et remonte quand elle est inactive
            ModernMenu.dockEl.addEventListener("mouseenter", ModernMenu.reveal, false);
            ModernMenu.dockEl.addEventListener("focusin", ModernMenu.reveal, false);
            ModernMenu.dockEl.addEventListener("mouseleave", ModernMenu.scheduleHide, false);
            ModernMenu.dockEl.addEventListener("focusout", ModernMenu.scheduleHide, false);
            document.body.appendChild(ModernMenu.dockEl);
        }
        var cards = ModernMenu.cards();
        var html = "";
        for (var c = 0; c < cards.length; c++)
        {
            html += "<div class='ns-md-item" + (cards[c].wide ? " ns-md-wide" : "") + "'>";
            html += "<button type='button' class='ns-md-btn' aria-expanded='false' onclick='ModernMenu.toggle(" + c + ");return false;'>";
            html += "<span class='ns-md-ico'>" + (ModernMenu.icons[cards[c].icon] || ModernMenu.icons.about) + "</span>";
            html += "<span class='ns-md-label'>" + escapeHTML(_(cards[c].title)) + "</span><span class='ns-md-chev'></span></button>";
            html += "<div class='ns-md-panel' role='menu'>" + cards[c].html + "</div></div>";
        }
        ModernMenu.dockEl.innerHTML = html;
        ModernMenu.dockEl.style.display = "flex";
        ModernMenu.openIndex = -1;
    },

    toggle: function(index)
    {
        var wasOpen = (ModernMenu.openIndex === index);
        ModernMenu.closePanel();
        if (wasOpen) { return; }
        var items = ModernMenu.dockEl.querySelectorAll(".ns-md-item");
        if (index < items.length)
        {
            items[index].classList.add("ns-md-open");
            items[index].firstChild.setAttribute("aria-expanded", "true");
            ModernMenu.openIndex = index;
            ModernMenu.reveal();
            ModernMenu.placePanel();
        }
    },

    // La carte reste entièrement visible à l'écran
    placePanel: function()
    {
        if ((ModernMenu.openIndex < 0) || (ModernMenu.dockEl === null))
        {
            return;
        }
        var item = ModernMenu.dockEl.querySelectorAll(".ns-md-item")[ModernMenu.openIndex];
        if (!item) { return; }
        var panel = item.querySelector(".ns-md-panel");
        panel.style.left = "0px";
        var itemLeft = item.getBoundingClientRect().left;
        var w = panel.offsetWidth;
        var vw = document.documentElement.clientWidth;
        var left = Math.min(0, vw - 10 - w - itemLeft);
        left = Math.max(left, 10 - itemLeft);
        panel.style.left = left + "px";
    },

    closePanel: function()
    {
        if (ModernMenu.dockEl === null) { return; }
        var open = ModernMenu.dockEl.querySelectorAll(".ns-md-open");
        for (var i = 0; i < open.length; i++)
        {
            open[i].classList.remove("ns-md-open");
            open[i].firstChild.setAttribute("aria-expanded", "false");
        }
        ModernMenu.openIndex = -1;
        ModernMenu.scheduleHide();
    }
};
