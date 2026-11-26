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

function deleteSelected() 
{
    if ((network.getSelected() !== null) && (network.getSelected() instanceof Host)) 
    {
        if (confirm(_("Do you really want to delete the selected element?"))) 
        {
            network.deleteSelectedElement();
            uimanager.selectedElementDeleted();
        }
    } 
    else if ((network.getSelected() !== null) && (network.getSelected() instanceof Link)) 
    {
        if (confirm(_("Do you really want to delete the selected link?"))) 
        {
            network.deleteSelectedLink();
            uimanager.selectedLineDeleted();
        }
    }
}

var Network = function(imgs, context, w, h) 
{
    var elements = {};
    var links = [];
    var images = imgs;
    var ctx = context;
    var _self = this;
    var W = w;
    var H = h;
    var zoom = 1;
    var worldW = 0;   // taille de la zone de travail (unités du canvas, avant zoom)
    var worldH = 0;
    var MAX_CANVAS = 16000;
    var selected = null;
    
    var lastFrameTime = null;
    var accumulator = 0;

    // Boucle d'animation : la simulation avance par pas fixes de REFRESH_INTERVAL
    // (vitesse identique quelle que soit la fréquence de l'écran) et le dessin est
    // synchronisé sur l'écran via requestAnimationFrame (mis en pause quand l'onglet
    // est masqué, ce qui évite de consommer du CPU inutilement dans Firefox).
    function frame(timestamp) 
    {
        if (lastFrameTime === null) 
        {
            lastFrameTime = timestamp;
        }
        accumulator += Math.min(timestamp - lastFrameTime, 250);
        lastFrameTime = timestamp;
        
        while (accumulator >= REFRESH_INTERVAL) 
        {
            updateSimulation();
            accumulator -= REFRESH_INTERVAL;
        }
        
        updateCanvasSize();
        render();
        window.requestAnimationFrame(frame);
    }

    // ---- Zone de travail et zoom ------------------------------------------------
    // La zone de travail s'agrandit quand on éloigne un objet du bord et se réduit quand il revient :
    // elle couvre au minimum la fenêtre, et au maximum les objets + une marge.
    function computeWorldSize()
    {
        var dpr = window.devicePixelRatio || 1;
        var vw = (document.documentElement.clientWidth || window.innerWidth) - nsLeftInset();
        var vh = document.documentElement.clientHeight || window.innerHeight;
        var needW = 0;
        var needH = 0;
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++)
        {
            var r = elements[keys[i]].getDrawable().getRect();
            // + largeur / hauteur approximatives du libellé sous l'objet, + marge
            needW = Math.max(needW, r.x + r.width + 260);
            needH = Math.max(needH, r.y + r.height + 200);
        }
        needW = Math.ceil(needW / 200) * 200;
        needH = Math.ceil(needH / 200) * 200;
        var limit = Math.floor(MAX_CANVAS / zoom);
        return {
            w: Math.min(limit, Math.max(Math.floor(vw * dpr / zoom), needW)),
            h: Math.min(limit, Math.max(Math.floor(vh * dpr / zoom), needH))
        };
    }

    function updateCanvasSize(force)
    {
        var size = computeWorldSize();
        if ((force !== true) && (size.w === worldW) && (size.h === worldH))
        {
            return;
        }
        worldW = size.w;
        worldH = size.h;
        var dpr = window.devicePixelRatio || 1;
        var canvas = ctx.canvas;
        // Arrondi « par défaut » : le canevas ne dépasse jamais la fenêtre de quelques fractions de pixel.
        // (Avec un arrondi par excès, un ascenseur apparaissait, réduisait la fenêtre, puis disparaissait :
        // la barre de défilement « tremblait » en boucle, surtout après un zoom.)
        canvas.width = Math.max(1, Math.floor(worldW * zoom));
        canvas.height = Math.max(1, Math.floor(worldH * zoom));
        canvas.style.width = (canvas.width / dpr) + "px";
        canvas.style.height = (canvas.height / dpr) + "px";
        W = canvas.width;
        H = canvas.height;
    }

    this.getZoom = function()
    {
        return zoom;
    };

    // Change le zoom en gardant le même point au centre de la fenêtre
    this.setZoom = function(z)
    {
        z = Math.max(0.25, Math.min(4, z));
        if (Math.abs(z - zoom) < 0.0001)
        {
            return;
        }
        var dpr = window.devicePixelRatio || 1;
        var vw = document.documentElement.clientWidth;
        var vh = document.documentElement.clientHeight;
        var cx = (getPageScrollX() + vw / 2) * dpr / zoom;
        var cy = (getPageScrollY() + vh / 2) * dpr / zoom;
        uimanager.hideMenus();
        hideCanvasMenu();
        zoom = z;
        updateCanvasSize(true);
        window.scrollTo(cx * zoom / dpr - vw / 2, cy * zoom / dpr - vh / 2);
        ZoomControls.refresh();
        try { window.localStorage.setItem("networksimulator.zoom", String(zoom)); } catch (e) {}
        // Les menus contextuels sont repositionnés pour le nouveau zoom
        if ((selected !== null) && (selected instanceof Host))
        {
            selected.drawableChanged();
        }
    };

    this.init = function() 
    {
        window.requestAnimationFrame(frame);
    };
    
    this.getImages = function() 
    {
        return images;
    };
    
    this.createComputer = function(x, y) 
    {
        var c = new Host("computer", 1);
        c.getDrawable().setPosition(x, y);
        c.getDrawable().setImage(images[IMAGE_COMPUTER]);
        
        var dhcpClient = new DHCPClient(0);
        c.addApp(dhcpClient, -1, false);
        
        var dnsClient = new DNSClient(0);
        c.addApp(dnsClient, -1, false);
        
        var httpClient = new HTTPClient(0);
        c.addApp(httpClient, -1, false);
        
        c.addApp(new PrintClient(0), -1, false);
        
        elements[c.id] = c;
        
        return c.id;
    };
    
    // Zone Internet (nuage) : seuls les routeurs peuvent s'y relier, sans limite de connexions
    this.createInternet = function(x, y)
    {
        var c = new Host("internet", 1);
        c.getDrawable().setPosition(x, y);
        c.getDrawable().setImage(images[IMAGE_CLOUD]);
        elements[c.id] = c;

        return c.id;
    };

    this.getLinks = function()
    {
        return links.slice();
    };

    // Une des interfaces de cet objet a-t-elle cette adresse IP ?
    function hostHasIP(h, ip)
    {
        var c = h.getConnectable();
        for (var k = 0; k < c.getConnectorNumber(); k++)
        {
            var info = c.getIPInfo(k);
            if ((info !== null) && (info.getIPv4() === ip)) { return true; }
        }
        return false;
    }

    // Un objet (autre que « except ») possède-t-il déjà cette adresse IP ?
    this.isIPInUse = function(ip, except)
    {
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++)
        {
            if ((elements[keys[i]] !== except) && hostHasIP(elements[keys[i]], ip)) { return true; }
        }
        return false;
    };

    // Pastille de résultat d'un ping : sur l'objet qui possède l'adresse (ou la zone Internet qui la déclare) ;
    // en cas d'échec sans destinataire connu, sur l'objet d'origine.
    this.markPing = function(ip, ok, origin)
    {
        var keys = Object.keys(elements);
        var done = false;
        for (var i = 0; i < keys.length; i++)
        {
            var h = elements[keys[i]];
            var hit = (h.getType() === "internet") ? (h.findSiteByIP(ip) !== null) : hostHasIP(h, ip);
            if (hit)
            {
                h.flashStatus(ok, ip);
                done = true;
            }
        }
        if (!done && origin)
        {
            origin.flashStatus(ok, ip);
        }
        return done;
    };

    // Adresse IP d'un nom de site déclaré dans une zone Internet (null s'il est inconnu)
    this.resolveInternetName = function(domain)
    {
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++)
        {
            if (elements[keys[i]].getType() === "internet")
            {
                var site = elements[keys[i]].findSiteByName(domain);
                if (site !== null)
                {
                    return site.ip;
                }
            }
        }
        return null;
    };

    // Une zone Internet garde toujours une interface libre : « sans limite » de routeurs reliés
    function ensureCloudPort(host)
    {
        if ((host.getType() === "internet") && (host.getConnectable().getFirstFreeConnector() === false))
        {
            new Connector(host.getConnectable());
        }
    }

    // Ordinateur portable : poste dont la seule connexion possible est le Wi-Fi (carte Wi-Fi intégrée)
    this.createLaptop = function(x, y) 
    {
        var c = new Host("laptop", 1);
        c.getDrawable().setPosition(x, y);
        c.getDrawable().setImage(images[IMAGE_LAPTOP]);
        c.addApp(new DHCPClient(0), -1, false);
        c.addApp(new DNSClient(0), -1, false);
        c.addApp(new HTTPClient(0), -1, false);
        c.addApp(new PrintClient(0), -1, false);
        elements[c.id] = c;
        
        return c.id;
    };
    
    this.createDHCPServer = function(x, y) 
    {
        var c = new Host("dhcpserver", 1);
        c.getDrawable().setPosition(x, y);
        c.getDrawable().setImage(images[IMAGE_SERVERDHCP]);
        var dhcpServer = new DHCPServer(0);
        c.addApp(dhcpServer, 67, true);
        elements[c.id] = c;
        
        return c.id;
    };
    
    this.createDNSServer = function(x, y) 
    {
        var c = new Host("dnsserver", 1);
        c.getDrawable().setPosition(x, y);
        c.getDrawable().setImage(images[IMAGE_SERVERDNS]);
        var dnsServer = new DNSServer(0);
        c.addApp(dnsServer, 53, true);
        elements[c.id] = c;
        
        return c.id;
    };
    
    this.createHTTPServer = function(x, y) 
    {
        var c = new Host("httpserver", 1);
        c.getDrawable().setPosition(x, y);
        c.getDrawable().setImage(images[IMAGE_SERVERWEB]);
        var httpServer = new HTTPServer(0);
        c.addApp(httpServer, 80, true);
        elements[c.id] = c;
        
        return c.id;
    };
    
    this.createSwitch = function(x, y, ports) 
    {
        var s = new Host("switch", ports);
        s.getDrawable().setPosition(x, y);
        s.getDrawable().setImage(images[IMAGE_SWITCH]);
        elements[s.id] = s;
        
        return s.id;
    };
    
    this.createRouter = function(x, y) 
    {
        var r = new Host("router", 2);
        r.getDrawable().setPosition(x, y);
        r.getDrawable().setImage(images[IMAGE_ROUTER]);
        elements[r.id] = r;
        
        return r.id;
    };
    
    // Firewall : 4 cartes réseau indépendantes. Carte 0 = WAN (DHCP automatique, uniquement vers Internet),
    // cartes 1 à 3 = LAN, chacune avec son propre réseau et un serveur DHCP en option. Pas de règles.
    this.createFirewall = function(x, y)
    {
        var f = new Host("firewall", 4);
        f.getDrawable().setPosition(x, y);
        f.getDrawable().setImage(images[IMAGE_FIREWALL]);
        for (var i = 1; i <= 3; i++)
        {
            var info = f.getConnectable().getIPInfo(i);
            info.setIPv4("192.168." + i + ".1");
            info.setNetmask("255.255.255.0");
            info.setStatic(true);
        }
        f.addApp(new FirewallDHCP(0), 67, true);
        elements[f.id] = f;

        return f.id;
    };

    // Carte WAN d'un firewall : adresse publique fictive obtenue « en DHCP » dès qu'elle est reliée à Internet
    this.refreshFirewallWans = function()
    {
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++)
        {
            var h = elements[keys[i]];
            if (h.getType() !== "firewall") { continue; }
            var peer = h.getConnectable().getConnector(ROUTER_WAN).getConnectedConnector();
            if ((peer !== null) && (peer.getConnectable().getOwner().getType() === "internet"))
            {
                h.leaseWAN();
            }
            else
            {
                h.releaseWAN();
            }
        }
    };

    this.createPrinter = function(x, y) 
    {
        var c = new Host("printer", 1);
        c.getDrawable().setPosition(x, y);
        c.getDrawable().setImage(images[IMAGE_PRINTER]);
        
        c.addApp(new DHCPClient(0), -1, false);
        c.addApp(new DNSClient(0), -1, false);
        // Service d'impression : port RAW/JetDirect 9100 ; page d'administration : HTTP 80
        c.addApp(new PrinterService(0), 9100, true);
        c.addApp(new PrinterWeb(0), 80, true);
        
        elements[c.id] = c;
        
        return c.id;
    };
    
    this.createAccessPoint = function(x, y) 
    {
        // 1 port filaire (LAN) + 8 emplacements radio (stations Wi-Fi)
        var a = new Host("accesspoint", 9);
        a.getDrawable().setPosition(x, y);
        a.getDrawable().setImage(images[IMAGE_ACCESSPOINT]);
        elements[a.id] = a;
        
        return a.id;
    };
    
    this.getElements = function() 
    {
        var result = [];
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++) 
        {
            result.push(elements[keys[i]]);
        }
        return result;
    };
    
    // Contrôle de l'association Wi-Fi entre deux connecteurs : retourne null si elle est
    // possible (ou si aucun des deux n'est un port radio), sinon le message d'erreur.
    function checkWirelessCompat(conn1, conn2) 
    {
        var h1 = conn1.getConnectable().getOwner();
        var h2 = conn2.getConnectable().getOwner();
        var w1 = h1.isWirelessPort(conn1.getConnectable().getConnectorPos(conn1));
        var w2 = h2.isWirelessPort(conn2.getConnectable().getConnectorPos(conn2));
        
        // Zone Internet : uniquement reliée à des routeurs ou à la carte WAN d'un firewall
        if ((h1.getType() === "internet") || (h2.getType() === "internet"))
        {
            var other = (h1.getType() === "internet") ? h2 : h1;
            var otherConn = (h1.getType() === "internet") ? conn2 : conn1;
            if (!isRoutingType(other.getType()))
            {
                return _("The Internet zone can only be linked to routers.");
            }
            if ((other.getType() === "firewall") && (otherConn.getConnectable().getConnectorPos(otherConn) !== ROUTER_WAN))
            {
                return _("Only the WAN card of a firewall can be linked to the Internet zone.");
            }
            return null;
        }
        // La carte WAN d'un firewall ne se relie qu'à Internet
        if (((h1.getType() === "firewall") && (conn1.getConnectable().getConnectorPos(conn1) === ROUTER_WAN)) ||
            ((h2.getType() === "firewall") && (conn2.getConnectable().getConnectorPos(conn2) === ROUTER_WAN)))
        {
            return _("The WAN card of a firewall can only be linked to the Internet zone.");
        }
        
        if (!w1 && !w2) 
        {
            // Liaison filaire : un portable n'a pas de prise réseau, seulement une carte Wi-Fi
            if ((h1.getType() === "laptop") || (h2.getType() === "laptop"))
            {
                return _("A laptop only works over Wi-Fi: link it to a Wi-Fi slot of an access point.");
            }
            return null;
        }
        if (w1 && w2) 
        {
            return _("Two Wi-Fi ports cannot be linked together.");
        }
        var ap = w1 ? h1 : h2;
        var station = w1 ? h2 : h1;
        var apwifi = ap.getWifi();
        var stwifi = station.getWifi();
        
        if (!station.isWifiStation()) 
        {
            return _("Only laptops and printers can join a Wi-Fi network. Computers and servers use a cable.");
        }
        if (!apwifi.enabled) 
        {
            return _("Wi-Fi is turned off on the access point:") + " " + ap.getName();
        }
        if (stwifi.ssid !== apwifi.ssid) 
        {
            return _("Wi-Fi network (SSID) mismatch. Configure the Wi-Fi connection of:") + " " + station.getName();
        }
        if ((apwifi.security !== "open") && (stwifi.key !== apwifi.key)) 
        {
            return _("Wrong Wi-Fi password. Configure the Wi-Fi connection of:") + " " + station.getName();
        }
        return null;
    }
    
    var lastLinkError = null;
    
    this.getLastLinkError = function() 
    {
        return lastLinkError;
    };
    
    // Dissocie les stations dont les paramètres ne correspondent plus à ceux de la borne.
    // Retourne la liste des noms d'équipements déconnectés.
    this.checkWirelessLinks = function() 
    {
        var dropped = [];
        var current = links.slice();
        for (var i = 0; i < current.length; i++) 
        {
            if (checkWirelessCompat(current[i].getConnector1(), current[i].getConnector2()) !== null) 
            {
                var c1 = current[i].getConnector1().getConnectable().getOwner();
                var c2 = current[i].getConnector2().getConnectable().getOwner();
                dropped.push(c1.getName() + " \u2194 " + c2.getName());
                if ((selected === current[i]) && (selected !== null)) 
                {
                    selected = null;
                }
                deleteLink(current[i]);
            }
        }
        return dropped;
    };
    
    // Bornes proches utilisant un canal qui se recouvre (même bande de fréquence)
    this.getChannelConflicts = function(ap) 
    {
        var result = [];
        var w = ap.getWifi();
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++) 
        {
            var other = elements[keys[i]];
            if ((other === ap) || (other.getType() !== "accesspoint") || !other.getWifi().enabled) 
            {
                continue;
            }
            var ow = other.getWifi();
            var dx = other.getDrawable().getX() - ap.getDrawable().getX();
            var dy = other.getDrawable().getY() - ap.getDrawable().getY();
            var near = Math.sqrt(dx * dx + dy * dy) < 500;
            // 2,4 GHz : les canaux se recouvrent s'ils sont distants de moins de 5 ; 5 GHz : même canal
            var overlap = (ow.band === w.band) && ((w.band === "5") ? (ow.channel === w.channel) : (Math.abs(ow.channel - w.channel) < 5));
            if (near && overlap) 
            {
                result.push(other);
            }
        }
        return result;
    };
    
    this.createLink = function(e1, c1, e2, c2) 
    {
        lastLinkError = null;
        var element1 = elements[e1];
        var element2 = elements[e2];
        var success = false;
        
        // Correction : un équipement ne peut pas être relié à lui-même par le même port,
        // et un connecteur déjà relié ne peut pas recevoir un second lien.
        if (!element1 || !element2) 
        {
            return success;
        }
        
        var connector1 = element1.getConnectable().getConnector(c1);
        var connector2 = element2.getConnectable().getConnector(c2);
        
        if ((connector1 !== undefined) && (connector2 !== undefined) && (connector1 !== null) && (connector2 !== null)
            && (connector1 !== connector2) && !connector1.isConnected() && !connector2.isConnected()) 
        {
            lastLinkError = checkWirelessCompat(connector1, connector2);
            if (lastLinkError !== null) 
            {
                return false;
            }
            var link = new Link(connector1, connector2);
            links.push(link);
            success = links.length;
            ensureCloudPort(element1);
            ensureCloudPort(element2);
            _self.refreshFirewallWans();
        }
        
        return success;
    };
    
    this.getElement = function(id) 
    {
        var result = null;
        
        result = elements[id];
        
        return result;
    };
    
    this.getLink = function(pos) 
    {
        var result = null;
        
        if (pos < links.length) 
        {
            result = links[pos];
        }
        
        return result;
    };
    
    // Recherche du connecteur de sortie sur le plus court chemin vers la destination
    // (parcours en largeur). Remplace l'ancienne recherche en profondeur à liste
    // « visited » partagée, qui ne garantissait pas le plus court chemin.
    
    
    
    
    
    this.setSelected = function(s) 
    {
        selected = s;
    };
    
    this.getSelected = function() 
    {
        return selected;
    };
    
    function deleteLink(link) 
    {
        link.getConnector1().setLink(null);
        link.getConnector2().setLink(null);
        var pos = links.indexOf(link);
        if (pos >= 0) 
        {
            links.splice(pos, 1);
        }
        link.dispose();
        _self.refreshFirewallWans();
    }
    
    function deleteElement(element) 
    {
        // Correction : on utilise le paramètre « element » (et non la variable
        // « selected ») et on supprime l'entrée par son identifiant, car
        // elements.indexOf() ne retrouvait pas l'élément dans le tableau creux.
        var num = element.getConnectable().getConnectorNumber();
        for (var i = 0; i < num; i++) 
        {
            var connector = element.getConnectable().getConnector(i);
            if (connector.getLink() !== null) 
            {
                deleteLink(connector.getLink());
            }
        }
        delete elements[element.id];
    }
    
    this.deleteSelectedLink = function() 
    {
        if (selected !== null) 
        {
            deleteLink(selected);
            selected = null;
        }
    };
    
    this.deleteSelectedElement = function() 
    {
        if (selected !== null) 
        {
            deleteElement(selected);
            selected.dispose();
            selected = null;
        }
    };
    
    var groupLabels = [];
    var groupToggles = [];     // boutons replier / déplier : {name, x, y, w, h}
    var collapsedGroups = {};  // nom du groupe -> true quand il est replié en une seule icône G
    var currentFrames = {};    // cadres des groupes du dernier affichage

    this.isGroupCollapsed = function(name)
    {
        return collapsedGroups[name] === true;
    };

    // Équipement caché parce que son groupe est replié
    this.isHostHidden = function(host)
    {
        var g = host.getGroup();
        return (g !== null) && (collapsedGroups[g] === true);
    };

    function linkHosts(link)
    {
        return [link.getConnector1().getConnectable().getOwner(), link.getConnector2().getConnectable().getOwner()];
    }

    // Lien dont les deux extrémités sont dans le même groupe replié : il disparaît avec le groupe
    this.isLinkInsideCollapsed = function(link)
    {
        var h = linkHosts(link);
        return _self.isHostHidden(h[0]) && _self.isHostHidden(h[1]) && (h[0].getGroup() === h[1].getGroup());
    };

    // Lien dont au moins une extrémité est cachée : il n'est plus cliquable (il est dessiné vers l'icône G)
    this.isLinkTouchingCollapsed = function(link)
    {
        var h = linkHosts(link);
        return _self.isHostHidden(h[0]) || _self.isHostHidden(h[1]);
    };

    // Point où les liens d'un équipement sont dessinés : son centre, ou le centre de l'icône G si son groupe est replié
    this.getVisualCenter = function(host)
    {
        var d = host.getDrawable();
        if (_self.isHostHidden(host) && currentFrames[host.getGroup()])
        {
            var f = currentFrames[host.getGroup()];
            return {x: f.fx + f.fw / 2, y: f.fy + f.fh / 2};
        }
        return {x: d.getCenterX(), y: d.getCenterY()};
    };

    // Rectangle de l'icône G d'un groupe replié (coordonnées du monde)
    this.getCollapsedIconRect = function(name)
    {
        var f = currentFrames[name];
        if (!f)
        {
            return {x: 0, y: 0, width: 0, height: 0};
        }
        return {x: Math.round(f.fx + f.fw / 2 - 38), y: Math.round(f.fy + f.fh / 2 - 38), width: 76, height: 76};
    };

    this.toggleGroup = function(name)
    {
        var expanding = (collapsedGroups[name] === true);
        if (expanding)
        {
            delete collapsedGroups[name];
        }
        else
        {
            collapsedGroups[name] = true;
        }
        // Les équipements cachés ne doivent plus rester sélectionnés
        selected = null;
        uimanager.deselectAll();
        if (expanding)
        {
            // Le groupe retrouve toute sa place : les objets et groupes voisins s'écartent
            _self.resolveCollisions(_self.getGroupMembers(name));
        }
    };

    this.getGroupToggleAt = function(x, y)
    {
        for (var i = groupToggles.length - 1; i >= 0; i--)
        {
            var t = groupToggles[i];
            if ((x >= t.x) && (x <= t.x + t.w) && (y >= t.y) && (y <= t.y + t.h))
            {
                return t.name;
            }
        }
        return null;
    };

    this.invalidateGrid = function()
    {
        gridPattern = null;
    };

    // Étiquette de groupe située sous le point (x, y) (coordonnées du monde) : son nom, ou null
    this.getGroupLabelAt = function(x, y)
    {
        for (var i = groupLabels.length - 1; i >= 0; i--)
        {
            var g = groupLabels[i];
            if ((x >= g.x) && (x <= g.x + g.w) && (y >= g.y) && (y <= g.y + g.h))
            {
                return g.name;
            }
        }
        return null;
    };

    this.getGroupMembers = function(name)
    {
        var result = [];
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++)
        {
            if (elements[keys[i]].getGroup() === name)
            {
                result.push(elements[keys[i]]);
            }
        }
        return result;
    };

    // Supprime plusieurs équipements (et leurs liens) d'un coup
    this.removeElements = function(list)
    {
        for (var i = 0; i < list.length; i++)
        {
            if (elements[list[i].id] === list[i])
            {
                if (selected === list[i])
                {
                    selected = null;
                }
                deleteElement(list[i]);
                list[i].dispose();
            }
        }
    };

    function randomMAC()
    {
        var chars = "0123456789ABCDEF";
        var mac = "";
        for (var i = 0; i < 12; i++)
        {
            mac += chars.charAt(Math.floor(Math.random() * chars.length));
            if ((i % 2 === 1) && (i !== 11))
            {
                mac += ":";
            }
        }
        return mac;
    }

    // Copie des équipements : données sérialisées + liens internes à la sélection
    this.copyElements = function(list)
    {
        var result = {elements: [], links: [], minx: 1e9, miny: 1e9};
        var connectorIds = {};
        for (var i = 0; i < list.length; i++)
        {
            var data = JSON.parse(JSON.stringify(list[i].save()));
            result.elements.push(data);
            result.minx = Math.min(result.minx, data.drawable.X);
            result.miny = Math.min(result.miny, data.drawable.Y);
            var cons = data.connectable.connectors;
            for (var c = 0; c < cons.length; c++)
            {
                connectorIds[cons[c].id] = true;
            }
        }
        for (var l = 0; l < links.length; l++)
        {
            var ld = JSON.parse(JSON.stringify(links[l].save()));
            if (connectorIds[ld.connector1] && connectorIds[ld.connector2])
            {
                result.links.push(ld);
            }
        }
        return result;
    };

    // Colle une copie : de nouveaux identifiants, adresses MAC aléatoires, IP statiques retirées
    // (pas de doublon). Retourne les nouveaux équipements.
    this.pasteElements = function(clip, dx, dy)
    {
        var map = {};
        function nid(old)
        {
            if (!(old in map))
            {
                map[old] = getNextID();
            }
            return map[old];
        }
        var created = [];
        for (var i = 0; i < clip.elements.length; i++)
        {
            var e = JSON.parse(JSON.stringify(clip.elements[i]));
            var oldName = e.type + " " + e.id;
            e.id = nid(e.id);
            if (e.name === oldName)
            {
                e.name = e.type + " " + e.id;
            }
            e.drawable.id = nid(e.drawable.id);
            e.drawable.X += dx;
            e.drawable.Y += dy;
            var con = e.connectable;
            con.id = nid(con.id);
            for (var c = 0; c < con.connectors.length; c++)
            {
                con.connectors[c].id = nid(con.connectors[c].id);
            }
            if (con.trafficManager)
            {
                con.trafficManager.id = nid(con.trafficManager.id);
            }
            if (con.macaddresses)
            {
                for (var m = 0; m < con.macaddresses.length; m++)
                {
                    con.macaddresses[m] = randomMAC();
                }
            }
            if (con.ipinfos)
            {
                for (var p = 0; p < con.ipinfos.length; p++)
                {
                    if (con.ipinfos[p].static)
                    {
                        con.ipinfos[p].IPv4 = null;
                        con.ipinfos[p].static = false;
                    }
                }
            }
            var element = new Host(e.type, e.ports ? e.ports : (e.type === "router" ? 2 : (e.type === "firewall" ? 4 : 1)));
            element.load(e);
            elements[element.id] = element;
            created.push(element);
        }
        for (var k = 0; k < clip.links.length; k++)
        {
            var ld = JSON.parse(JSON.stringify(clip.links[k]));
            var c1 = _self.findConnector(map[ld.connector1]);
            var c2 = _self.findConnector(map[ld.connector2]);
            if ((c1 === null) || (c2 === null))
            {
                continue;
            }
            ld.id = nid(ld.id);
            ld.connector1 = map[ld.connector1];
            ld.connector2 = map[ld.connector2];
            var link = new Link(c1, c2);
            link.load(ld);
            links.push(link);
        }
        return created;
    };

    var GROUP_PAD = 14;      // marge entre les objets (et leur libellé) et le cadre

    // Cadres des groupes {nom: {fx, fy, fw, fh}}, en ignorant éventuellement des équipements (exclude)
    function computeGroupFrames(ctx, exclude)
    {
        var groups = {};
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++) 
        {
            var host = elements[keys[i]];
            if ((host.getGroup() !== null) && (!exclude || (exclude.indexOf(host) < 0)))
            {
                var data = groups[host.getGroup()];
                if (!data)
                {
                    data = {minx: 1000000, miny: 1000000, maxx: 0, maxy: 0};
                    groups[host.getGroup()] = data;
                }
                var rect = host.getDrawable().getBounds(ctx);
                data.minx = Math.min(data.minx, rect.x);
                data.miny = Math.min(data.miny, rect.y);
                data.maxx = Math.max(data.maxx, rect.x + rect.width);
                data.maxy = Math.max(data.maxy, rect.y + rect.height);
            }
        }
        var frames = {};
        var names = Object.keys(groups);
        for (var g = 0; g < names.length; g++)
        {
            var d = groups[names[g]];
            frames[names[g]] = {fx: d.minx - GROUP_PAD, fy: d.miny - GROUP_PAD, fw: d.maxx - d.minx + 2 * GROUP_PAD, fh: d.maxy - d.miny + 2 * GROUP_PAD};
        }
        return frames;
    }

    // Zone occupée par un groupe replié : l'icône G, son libellé et son bouton « + » (le reste du cadre est libre)
    function collapsedRect(ctx, name, fr)
    {
        var count = _self.getGroupMembers(name).length;
        var cx = fr.fx + fr.fw / 2;
        var cy = fr.fy + fr.fh / 2;
        ctx.save();
        ctx.font = "800 15px Manrope, 'Open Sans', Arial, sans-serif";
        var w1 = ctx.measureText(name).width;
        ctx.font = "700 13px 'Open Sans', Arial, sans-serif";
        var w2 = ctx.measureText(count + " " + _(count > 1 ? "devices" : "device")).width;
        ctx.restore();
        var boxW = Math.max(w1, w2) + 14;
        var left = Math.min(cx - G_ICON / 2, cx - boxW / 2) - 2;
        var right = Math.max(cx + G_ICON / 2, cx + boxW / 2) + TOGGLE / 2 + 2;
        var top = cy - G_ICON / 2 - TOGGLE / 2;
        var bottom = cy - G_ICON / 2 + G_ICON + 2 + 42;
        return {x: left, y: top, w: right - left, h: bottom - top};
    }

    // Groupe dont le cadre (calculé sans les équipements déplacés) contient le centre de l'équipement
    function groupUnder(host, moving)
    {
        var frames = computeGroupFrames(ctx, moving);
        var d = host.getDrawable();
        var cx = d.getCenterX();
        var cy = d.getCenterY();
        var names = Object.keys(frames);
        var found = null;
        for (var i = 0; i < names.length; i++)
        {
            var f = frames[names[i]];
            if (collapsedGroups[names[i]] === true)
            {
                var cr = collapsedRect(ctx, names[i], f);
                f = {fx: cr.x, fy: cr.y, fw: cr.w, fh: cr.h};
            }
            if ((cx >= f.fx) && (cx <= f.fx + f.fw) && (cy >= f.fy) && (cy <= f.fy + f.fh))
            {
                found = names[i];
            }
        }
        return found;
    }

    // ---------------------------------------------------------------------------------
    // Collisions : ni chevauchement d'objets ni de groupes ; ceux qui arrivent poussent les autres
    // ---------------------------------------------------------------------------------
    var UNIT_GAP = 16;       // espace minimal entre deux objets / groupes
    var MIN_X = 10;
    var HEADER_PX = 56;      // hauteur de l'en-tête fixe (px écran)
    var TOP_GAP_PX = 28;     // marge de confort sous l'en-tête (px écran)
    var LABEL_H = 32;        // hauteur occupée par le nom d'un groupe au-dessus de son cadre

    // Limite haute de la zone de travail (coordonnées du monde) : sous l'en-tête fixe, avec une marge,
    // pour que les objets et les étiquettes restent toujours attrapables
    function minY()
    {
        var c = document.getElementById("simcanvas");
        var k = 1;
        if (c)
        {
            var r = c.getBoundingClientRect();
            k = (r.width > 0) ? (c.width / r.width) : 1;
        }
        return (nsHeaderBottom() + TOP_GAP_PX) * k / zoom;
    }
    this.getTopLimit = minY;

    // Décale l'ensemble donné (d'un bloc, sans le déformer) pour qu'il ne passe ni sous l'en-tête
    // ni hors de la zone à gauche ; le nom des groupes est pris en compte
    this.clampToWorkArea = function(hosts)
    {
        if (!hosts || (hosts.length === 0))
        {
            return false;
        }
        var top = 1e9;
        var left = 1e9;
        for (var i = 0; i < hosts.length; i++)
        {
            var b = hosts[i].getDrawable().getBounds(ctx);
            var grouped = (hosts[i].getGroup() !== null);
            top = Math.min(top, b.y - (grouped ? GROUP_PAD + LABEL_H : 0));
            left = Math.min(left, b.x - (grouped ? GROUP_PAD : 0));
        }
        var dy = Math.max(0, minY() - top);
        var dx = Math.max(0, MIN_X - left);
        if ((dx === 0) && (dy === 0))
        {
            return false;
        }
        for (var j = 0; j < hosts.length; j++)
        {
            var d = hosts[j].getDrawable();
            d.setPosition(d.getX() + dx, d.getY() + dy);
        }
        return true;
    };

    // À l'ouverture d'un réseau : tout est décalé d'un bloc si quelque chose dépasse sous l'en-tête
    this.fitToWorkArea = function()
    {
        return _self.clampToWorkArea(_self.getElements());
    };

    // « Unités » qui occupent la zone de travail : chaque objet isolé, chaque groupe déplié (cadre + nom)
    // et chaque groupe replié (icône G seulement)
    function computeUnits(ctx)
    {
        var frames = computeGroupFrames(ctx, null);
        var units = [];
        var names = Object.keys(frames);
        var byGroup = {};
        for (var g = 0; g < names.length; g++)
        {
            var fr = frames[names[g]];
            var rect;
            if (collapsedGroups[names[g]] === true)
            {
                rect = collapsedRect(ctx, names[g], fr);
            }
            else
            {
                ctx.save();
                ctx.font = "800 17px Manrope, 'Open Sans', sans-serif";
                var lw = ctx.measureText(names[g]).width + 14 + TOGGLE + 6;
                ctx.restore();
                rect = {x: fr.fx - 2, y: fr.fy - 32, w: Math.max(fr.fw + 4, lw), h: fr.fh + 32};
            }
            var u = {name: names[g], members: [], rect: rect, pushes: 0};
            byGroup[names[g]] = u;
            units.push(u);
        }
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++)
        {
            var host = elements[keys[i]];
            if (host.getGroup() !== null)
            {
                if (byGroup[host.getGroup()])
                {
                    byGroup[host.getGroup()].members.push(host);
                }
                continue;
            }
            var b = host.getDrawable().getBounds(ctx);
            units.push({name: null, members: [host], rect: {x: b.x, y: b.y, w: b.width, h: b.height}, pushes: 0});
        }
        return units;
    }

    function rectsOverlap(a, b, gap)
    {
        return (a.x < b.x + b.w + gap) && (b.x < a.x + a.w + gap) && (a.y < b.y + b.h + gap) && (b.y < a.y + a.h + gap);
    }

    function moveUnit(u, dx, dy)
    {
        for (var i = 0; i < u.members.length; i++)
        {
            var d = u.members[i].getDrawable();
            d.setPosition(d.getX() + dx, d.getY() + dy);
        }
        u.rect.x += dx;
        u.rect.y += dy;
    }

    // Pousse b hors de a (plus petit déplacement qui les sépare), sans sortir par le haut ni la gauche
    function pushAway(a, b)
    {
        var ax = a.rect.x + a.rect.w / 2, ay = a.rect.y + a.rect.h / 2;
        var bx = b.rect.x + b.rect.w / 2, by = b.rect.y + b.rect.h / 2;
        var options = [
            {dx: a.rect.x + a.rect.w + UNIT_GAP - b.rect.x, dy: 0, natural: bx >= ax},
            {dx: -(b.rect.x + b.rect.w + UNIT_GAP - a.rect.x), dy: 0, natural: bx < ax},
            {dx: 0, dy: a.rect.y + a.rect.h + UNIT_GAP - b.rect.y, natural: by >= ay},
            {dx: 0, dy: -(b.rect.y + b.rect.h + UNIT_GAP - a.rect.y), natural: by < ay}
        ];
        var best = null;
        var bestScore = Infinity;
        for (var i = 0; i < options.length; i++)
        {
            var o = options[i];
            if (b.rect.x + o.dx < MIN_X || b.rect.y + (o.dy || 0) < minY())
            {
                continue;
            }
            var score = Math.abs(o.dx) + Math.abs(o.dy || 0) + (o.natural ? 0 : 5000);
            if (score < bestScore)
            {
                bestScore = score;
                best = o;
            }
        }
        if (best === null)
        {
            best = options[0];
        }
        moveUnit(b, best.dx, best.dy || 0);
    }

    // Les équipements d'un même groupe ne se chevauchent pas non plus : les non-déplacés s'écartent
    function separateGroupMembers(ctx, anchors)
    {
        var units = computeUnits(ctx);
        for (var u = 0; u < units.length; u++)
        {
            var m = units[u].members;
            if (m.length < 2)
            {
                continue;
            }
            for (var pass = 0; pass < 20; pass++)
            {
                var moved = false;
                for (var i = 0; i < m.length; i++)
                {
                    for (var j = i + 1; j < m.length; j++)
                    {
                        var bi = m[i].getDrawable().getBounds(ctx);
                        var bj = m[j].getDrawable().getBounds(ctx);
                        var ra = {x: bi.x, y: bi.y, w: bi.width, h: bi.height};
                        var rb = {x: bj.x, y: bj.y, w: bj.width, h: bj.height};
                        if (rectsOverlap(ra, rb, 8))
                        {
                            var mover = (anchors.indexOf(m[j]) >= 0 && anchors.indexOf(m[i]) < 0) ? m[i] : m[j];
                            var fixed = (mover === m[j]) ? ra : rb;
                            var mv = (mover === m[j]) ? rb : ra;
                            var fakeA = {rect: fixed};
                            var fakeB = {rect: mv, members: [mover]};
                            var savedGap = UNIT_GAP;
                            UNIT_GAP = 8;
                            pushAway(fakeA, fakeB);
                            UNIT_GAP = savedGap;
                            moved = true;
                        }
                    }
                }
                if (!moved)
                {
                    break;
                }
            }
        }
    }

    // anchors : équipements qui viennent d'être déplacés, créés ou dépliés ; ils gardent leur place
    // et poussent les objets / groupes qu'ils touchent (en cascade).
    this.resolveCollisions = function(anchors)
    {
        anchors = anchors || [];
        if (anchors.length === 0)
        {
            return 0;
        }
        separateGroupMembers(ctx, anchors);
        var units = computeUnits(ctx);
        var queue = [];
        var isAnchor = function(u)
        {
            for (var i = 0; i < u.members.length; i++)
            {
                if (anchors.indexOf(u.members[i]) >= 0)
                {
                    return true;
                }
            }
            return false;
        };
        for (var k = 0; k < units.length; k++)
        {
            if (isAnchor(units[k]))
            {
                queue.push(units[k]);
            }
        }
        var guard = 0;
        var moves = 0;
        while ((queue.length > 0) && (guard++ < 600))
        {
            var a = queue.shift();
            for (var j = 0; j < units.length; j++)
            {
                var b = units[j];
                if ((b === a) || !rectsOverlap(a.rect, b.rect, UNIT_GAP))
                {
                    continue;
                }
                // Les objets déplacés ensemble gardent leurs positions relatives
                if (isAnchor(a) && isAnchor(b) && (a.pushes === 0) && (b.pushes === 0))
                {
                    continue;
                }
                if (b.pushes < 10)
                {
                    pushAway(a, b);
                    b.pushes++;
                    moves++;
                    queue.push(b);
                }
            }
        }
        return moves;
    };

    // Nombre de paires d'objets / groupes qui se chevauchent (0 = zone de travail propre)
    this.countOverlaps = function()
    {
        var units = computeUnits(ctx);
        var n = 0;
        for (var i = 0; i < units.length; i++)
        {
            for (var j = i + 1; j < units.length; j++)
            {
                if (rectsOverlap(units[i].rect, units[j].rect, 0))
                {
                    n++;
                }
            }
        }
        return n;
    };

    // Zone libre pour un nouvel objet ? (rect : {x, y, w, h} en coordonnées du monde)
    this.isRectFree = function(rect)
    {
        var units = computeUnits(ctx);
        for (var i = 0; i < units.length; i++)
        {
            if (rectsOverlap(rect, units[i].rect, 0))
            {
                return false;
            }
        }
        return true;
    };

    var draggingList = null;

    // Équipements en cours de déplacement (pour surligner le groupe d'accueil) ou null
    this.setDragging = function(list)
    {
        draggingList = (list && list.length > 0) ? list : null;
    };

    // Fin d'un déplacement : chaque équipement lâché dans le cadre d'un autre groupe en prend le nom.
    // Retourne le nombre d'équipements dont le groupe a changé.
    this.dropIntoGroups = function(list)
    {
        draggingList = null;
        var changes = [];
        for (var i = 0; i < list.length; i++)
        {
            var g = groupUnder(list[i], list);
            if ((g !== null) && (g !== list[i].getGroup()))
            {
                changes.push([list[i], g]);
            }
        }
        for (var c = 0; c < changes.length; c++)
        {
            changes[c][0].setGroup(changes[c][1]);
        }
        // Objet sans groupe lâché sur un autre objet sans groupe : un groupe est créé (nom aléatoire)
        var created = {};
        var keys = Object.keys(elements);
        for (var j = 0; j < list.length; j++)
        {
            var h = list[j];
            if ((h.getGroup() !== null) || _self.isHostHidden(h))
            {
                continue;
            }
            var hr = h.getDrawable().getRect();
            var hx = hr.x + hr.width / 2;
            var hy = hr.y + hr.height / 2;
            for (var k = 0; k < keys.length; k++)
            {
                var t = elements[keys[k]];
                if ((t === h) || (list.indexOf(t) >= 0) || (t.getGroup() !== null && created[t.id] === undefined))
                {
                    continue;
                }
                var tr = t.getDrawable().getRect();
                if ((hx >= tr.x - 6) && (hx <= tr.x + tr.width + 6) && (hy >= tr.y - 6) && (hy <= tr.y + tr.height + 6))
                {
                    var gname = (created[t.id] !== undefined) ? created[t.id] : _self.randomGroupName();
                    created[t.id] = gname;
                    t.setGroup(gname);
                    h.setGroup(gname);
                    changes.push([h, gname]);
                    break;
                }
            }
        }
        return changes.length;
    };

    // Nom de groupe aléatoire, jamais déjà utilisé
    this.randomGroupName = function()
    {
        var used = {};
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++)
        {
            if (elements[keys[i]].getGroup() !== null)
            {
                used[elements[keys[i]].getGroup()] = true;
            }
        }
        var name;
        do
        {
            name = _("Group") + " " + (100 + Math.floor(Math.random() * 900));
        }
        while (used[name] === true);
        return name;
    };

    // Renomme un groupe (et garde son état replié) ; retourne false si le nouveau nom est invalide
    this.renameGroup = function(oldName, newName)
    {
        newName = String(newName === null || newName === undefined ? "" : newName).trim().substring(0, 40);
        if ((newName === "") || (newName === oldName))
        {
            return false;
        }
        var members = _self.getGroupMembers(oldName);
        for (var i = 0; i < members.length; i++)
        {
            members[i].setGroup(newName);
        }
        if (collapsedGroups[oldName] === true)
        {
            delete collapsedGroups[oldName];
            collapsedGroups[newName] = true;
        }
        return true;
    };

    // Équipement dont la ligne du nom est sous le point (coordonnées du monde), ou null
    this.getNameHostAt = function(x, y)
    {
        var keys = Object.keys(elements);
        for (var i = keys.length - 1; i >= 0; i--)
        {
            var h = elements[keys[i]];
            if (_self.isHostHidden(h))
            {
                continue;
            }
            var r = h.getDrawable().getNameRect(ctx);
            if ((r !== null) && (x >= r.x) && (x <= r.x + r.w) && (y >= r.y) && (y <= r.y + r.h))
            {
                return h;
            }
        }
        return null;
    };

    // Rectangle du nom d'un groupe (étiquette d'un groupe déplié, ou texte sous l'icône G d'un groupe replié)
    this.getGroupNameRect = function(name)
    {
        for (var i = groupLabels.length - 1; i >= 0; i--)
        {
            if ((groupLabels[i].name === name) && (groupLabels[i].w !== groupLabels[i].h || groupLabels[i].h !== G_ICON))
            {
                return {x: groupLabels[i].x, y: groupLabels[i].y, w: groupLabels[i].w, h: groupLabels[i].h};
            }
        }
        return null;
    };

    // Rectangle à coins arrondis (sans dépendre de ctx.roundRect, absent des navigateurs plus anciens)
    function roundedRect(ctx, x, y, w, h, r)
    {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    var G_ICON = 76;         // côté de l'icône d'un groupe replié
    var TOGGLE = 22;         // côté du bouton replier / déplier

    // Groupe replié : une seule icône marquée d'un grand G, avec son nom et le nombre d'équipements
    function renderCollapsedGroup(ctx, name, fr)
    {
        var count = _self.getGroupMembers(name).length;
        var ix = Math.round(fr.fx + fr.fw / 2 - G_ICON / 2);
        var iy = Math.round(fr.fy + fr.fh / 2 - G_ICON / 2);
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.25)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        var grad = ctx.createLinearGradient(ix, iy, ix + G_ICON, iy + G_ICON);
        grad.addColorStop(0, "#00a2fc");
        grad.addColorStop(1, "#00507c");
        ctx.fillStyle = grad;
        roundedRect(ctx, ix, iy, G_ICON, G_ICON, 16);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = "#003c5d";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Reflet
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.beginPath();
        ctx.moveTo(ix + 16, iy + 1);
        ctx.lineTo(ix + G_ICON - 16, iy + 1);
        ctx.arcTo(ix + G_ICON - 1, iy + 1, ix + G_ICON - 1, iy + 16, 15);
        ctx.lineTo(ix + 1, iy + G_ICON * 0.55);
        ctx.lineTo(ix + 1, iy + 16);
        ctx.arcTo(ix + 1, iy + 1, ix + 16, iy + 1, 15);
        ctx.fill();
        // Grand G
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 54px Manrope, 'Open Sans', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("G", ix + G_ICON / 2, iy + G_ICON / 2 + 3);
        // Nom du groupe et nombre d'équipements (même style que les libellés des équipements)
        var line2 = count + " " + _(count > 1 ? "devices" : "device");
        ctx.textBaseline = "top";
        ctx.font = "800 15px Manrope, 'Open Sans', Arial, sans-serif";
        var w1 = ctx.measureText(name).width;
        ctx.font = "700 13px 'Open Sans', Arial, sans-serif";
        var w2 = ctx.measureText(line2).width;
        var boxW = Math.max(w1, w2) + 14;
        var boxX = ix + G_ICON / 2 - boxW / 2;
        var boxY = iy + G_ICON + 2;
        ctx.fillStyle = NSTheme.labelBg;
        ctx.fillRect(boxX, boxY, boxW, 42);
        ctx.fillStyle = NSTheme.labelBar;
        ctx.fillRect(boxX, boxY, 3, 42);
        ctx.fillStyle = NSTheme.labelName;
        ctx.font = "800 15px Manrope, 'Open Sans', Arial, sans-serif";
        ctx.fillText(name, ix + G_ICON / 2 + 1, boxY + 3);
        ctx.fillStyle = NSTheme.labelText;
        ctx.font = "700 13px 'Open Sans', Arial, sans-serif";
        ctx.fillText(line2, ix + G_ICON / 2 + 1, boxY + 22);
        // Bouton « déplier » (+) dans le coin haut-droit
        var bx = ix + G_ICON - TOGGLE / 2 - 2;
        var by = iy - TOGGLE / 2 + 2;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#00507c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx + TOGGLE / 2 - 1, by + TOGGLE / 2 - 1, TOGGLE / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#00507c";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx + 5, by + TOGGLE / 2 - 1);
        ctx.lineTo(bx + TOGGLE - 7, by + TOGGLE / 2 - 1);
        ctx.moveTo(bx + TOGGLE / 2 - 1, by + 5);
        ctx.lineTo(bx + TOGGLE / 2 - 1, by + TOGGLE - 7);
        ctx.stroke();
        ctx.restore();
        groupToggles.push({name: name, x: bx - 2, y: by - 2, w: TOGGLE + 4, h: TOGGLE + 4});
        // Cliquer sur l'icône ou sur son libellé sélectionne et déplace tout le groupe
        groupLabels.push({name: name, x: ix, y: iy, w: G_ICON, h: G_ICON});
        groupLabels.push({name: name, x: boxX, y: boxY, w: boxW, h: 42});
    }

    function renderGroups(ctx) 
    {
        groupLabels = [];
        groupToggles = [];
        var frames = currentFrames;
        // Un groupe qui n'existe plus ne reste pas « replié » en mémoire
        var cnames = Object.keys(collapsedGroups);
        for (var cn = 0; cn < cnames.length; cn++)
        {
            if (!frames[cnames[cn]])
            {
                delete collapsedGroups[cnames[cn]];
            }
        }
        var target = {};
        if (draggingList !== null)
        {
            for (var t = 0; t < draggingList.length; t++)
            {
                var tg = groupUnder(draggingList[t], draggingList);
                if ((tg !== null) && (tg !== draggingList[t].getGroup()))
                {
                    target[tg] = true;
                }
            }
        }
        var keys = Object.keys(frames);
        var GAP = 8;       // espace entre le cadre et le nom du groupe
        for (var i = 0; i < keys.length; i++) 
        {
            var fr = frames[keys[i]];
            if (collapsedGroups[keys[i]] === true)
            {
                renderCollapsedGroup(ctx, keys[i], fr);
                continue;
            }
            var fx = fr.fx;
            var fy = fr.fy;
            var fw = fr.fw;
            var fh = fr.fh;
            ctx.save();
            if (target[keys[i]])
            {
                // Groupe d'accueil : le cadre est mis en évidence pendant le déplacement
                ctx.fillStyle = "rgba(0,162,252,0.12)";
                ctx.fillRect(fx, fy, fw, fh);
                ctx.strokeStyle = "#00a2fc";
                ctx.lineWidth = 3;
            }
            else
            {
                ctx.strokeStyle = NSTheme.frame;
                ctx.lineWidth = 2;
            }
            ctx.setLineDash([8, 6]);
            ctx.strokeRect(fx, fy, fw, fh);
            ctx.setLineDash([]);
            // Nom du groupe : légèrement détaché, au-dessus du coin haut-gauche du cadre
            ctx.font = "800 17px Manrope, 'Open Sans', sans-serif";
            ctx.textBaseline = "bottom";
            var tw = ctx.measureText(keys[i]).width;
            var ty = Math.max(fy - GAP, 22);
            var lw = tw + 14 + TOGGLE + 6;
            ctx.fillStyle = NSTheme.groupBg;
            ctx.fillRect(fx - 2, ty - 22, lw, 26);
            ctx.fillStyle = NSTheme.labelBar;
            ctx.fillRect(fx - 2, ty - 22, 3, 26);
            groupLabels.push({name: keys[i], x: fx - 2, y: ty - 22, w: tw + 14, h: 26});
            ctx.fillStyle = NSTheme.groupText;
            ctx.fillText(keys[i], fx + 7, ty);
            // Bouton « replier » (−) à droite du nom : le groupe devient une seule icône G
            var bx = fx - 2 + tw + 14 + 2;
            var by = ty - 20;
            ctx.fillStyle = NSTheme.labelBar;
            roundedRect(ctx, bx, by, TOGGLE, TOGGLE, 4);
            ctx.fill();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(bx + 5, by + TOGGLE / 2);
            ctx.lineTo(bx + TOGGLE - 5, by + TOGGLE / 2);
            ctx.stroke();
            groupToggles.push({name: keys[i], x: bx, y: by, w: TOGGLE, h: TOGGLE});
            ctx.restore();
        }
    }
    
    // Avance la simulation d'un pas (déplacement des messages sur les liens)
    function updateSimulation() 
    {
        // On travaille sur une copie : la livraison d'un message peut créer/supprimer des liens
        var current = links.slice();
        for (var i = 0; i < current.length; i++) 
        {
            current[i].update();
        }
        // Équipements ayant une activité propre (ex. imprimante)
        var keys = Object.keys(elements);
        for (var j = 0; j < keys.length; j++) 
        {
            if (elements[keys[j]]) 
            {
                elements[keys[j]].update();
            }
        }
    }
    
    var gridPattern = null;

    function createGridPattern()
    {
        var tile = document.createElement("canvas");
        tile.width = 40;
        tile.height = 40;
        var c = tile.getContext("2d");
        if (c === null)
        {
            return null;
        }
        c.fillStyle = NSTheme.grid;
        c.fillRect(0, 0, 2, 2);
        return ctx.createPattern(tile, "repeat");
    }

    function render() 
    {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = NSTheme.bg;
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.scale(zoom, zoom);
        // Quadrillage discret (motif créé une seule fois)
        if (gridPattern === null)
        {
            gridPattern = createGridPattern();
        }
        if (gridPattern !== null)
        {
            ctx.fillStyle = gridPattern;
            ctx.fillRect(0, 0, worldW, worldH);
        }
        
        currentFrames = computeGroupFrames(ctx, null);
        
        for (var i = 0; i < links.length; i++) 
        {
            links[i].draw(ctx, selected === links[i]);
        }
        
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++) 
        {
            if (!_self.isHostHidden(elements[keys[i]]))
            {
                elements[keys[i]].getDrawable().draw(ctx);
            }
        }
        
        renderGroups(ctx);
        
        // Pastilles de résultat de ping : au-dessus des objets et des étiquettes de groupes
        for (var s = 0; s < keys.length; s++)
        {
            if (!_self.isHostHidden(elements[keys[s]]))
            {
                elements[keys[s]].drawStatus(ctx);
            }
        }
        
        multiselect.prune();
        multiselect.render(ctx);
        uimanager.render(ctx);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        uimanager.updateHeader();
        
        if (DEBUG)
        {
            ctx.fillStyle = "#000000";
            var coords = uimanager.getMousePos();
            ctx.fillText("Mouse coords - X: " + coords.X + " - Y: " + coords.Y, 10, 100);
        }
    }
    
    this.save = function() 
    {
        var result = {};
        result.version = 1;
        result.lastusedid = lastusedid;
        result.collapsedGroups = Object.keys(collapsedGroups);
        result.elements = [];
        result.links = [];
        
        var keys = Object.keys(elements);
        for (var i = 0; i < keys.length; i++) 
        {
            result.elements.push(elements[keys[i]].save());
        }
        
        for (var i = 0; i < links.length; i++) 
        {
            result.links.push(links[i].save());
        }
        
        return JSON.stringify(result);
    };
    
    this.load = function(data) 
    {
        // Validation minimale du fichier avant de toucher à l'état courant
        if ((data === null) || (typeof data !== "object") || (data.version !== 1)
            || !Array.isArray(data.elements) || !Array.isArray(data.links)) 
        {
            throw new Error("Invalid network file");
        }
        
        // On libère proprement les éléments et liens existants
        var oldkeys = Object.keys(elements);
        for (var k = 0; k < oldkeys.length; k++) 
        {
            elements[oldkeys[k]].dispose();
        }
        for (var l = 0; l < links.length; l++) 
        {
            links[l].dispose();
        }
        selected = null;
        
        uimanager.reset();
        collapsedGroups = {};
        loadv1(data);
        if (Array.isArray(data.collapsedGroups))
        {
            for (var cg = 0; cg < data.collapsedGroups.length; cg++)
            {
                if (typeof data.collapsedGroups[cg] === "string")
                {
                    collapsedGroups[data.collapsedGroups[cg]] = true;
                }
            }
        }
        // Rien ne doit rester caché sous l'en-tête
        _self.refreshFirewallWans();
        _self.fitToWorkArea();
    };
    
    function loadv1(data) 
    {
        links = [];
        elements = {};
        
        for (var i = 0; i < data.elements.length; i++) 
        {
            var element = null;
            var ports = 1;
            if (data.elements[i].ports) 
            {
                ports = data.elements[i].ports;
            } 
            else if (data.elements[i].type === "router") 
            {
                ports = 2;
            }
            else if (data.elements[i].type === "firewall")
            {
                ports = 4;
            }
            element = new Host(data.elements[i].type, ports);
            element.load(data.elements[i]);
            elements[element.id] = element;
        }
        
        for (var i = 0; i < data.links.length; i++) 
        {
            var c1 = _self.findConnector(data.links[i].connector1);
            var c2 = _self.findConnector(data.links[i].connector2);
            if ((c1 === null) || (c2 === null)) 
            {
                continue; // lien orphelin dans le fichier : on l'ignore
            }
            var link = new Link(c1, c2);
            link.load(data.links[i]);
            links.push(link);
        }
        
        // Fichiers créés avant la v2.0 : un ordinateur relié en Wi-Fi devient un portable
        var all = Object.keys(elements);
        for (var e = 0; e < all.length; e++)
        {
            if ((elements[all[e]].getType() === "computer") && (elements[all[e]].getWirelessAP() !== null))
            {
                elements[all[e]].becomeLaptop();
            }
        }
        
        if (typeof data.lastusedid === "number") 
        {
            lastusedid = Math.max(lastusedid, data.lastusedid);
        }
    }
    
    this.findConnector = function(id) 
    {
        var keys = Object.keys(elements);
        var result = null;
        var i = 0;
        while ((result === null) && (i < keys.length)) 
        {
            result = elements[keys[i]].getConnectable().findConnector(id);
            i++;
        }
        
        return result;
    };
};
