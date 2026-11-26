/*
 * This file is part of the Education Network Simulator project and covered
 * by GPLv3 license. See full terms in the LICENSE file at the root folder
 * or at http://www.gnu.org/licenses/gpl-3.0.html.
 */

// Serveur DHCP optionnel du firewall : un serveur indépendant par carte LAN.
// Une seule application écoute sur le port 67 ; elle répond sur la carte qui a reçu la demande.
var FirewallDHCP = function(ifacepos)
{
    var owner = null;
    var configs = {};     // ifacepos -> {enabled, first, last, dns1, dns2}
    var leases = {};      // ifacepos -> {mac -> ip}

    this.getId = function()
    {
        return "FirewallDHCP";
    };

    this.setOwner = function(o)
    {
        owner = o;
    };

    this.getIfacepos = function()
    {
        return ifacepos;
    };

    this.save = function()
    {
        return {version: 1, ifacepos: ifacepos, configs: configs};
    };

    this.load = function(data)
    {
        configs = {};
        if (data && data.configs)
        {
            for (var k in data.configs)
            {
                var c = data.configs[k];
                if (c && (typeof c === "object"))
                {
                    configs[k] = {enabled: c.enabled === true, first: c.first || null, last: c.last || null, dns1: c.dns1 || null, dns2: c.dns2 || null};
                }
            }
        }
    };

    this.getConfig = function(pos)
    {
        return (pos in configs) ? configs[pos] : null;
    };

    this.isEnabled = function(pos)
    {
        return (pos in configs) && configs[pos].enabled;
    };

    // Plage proposée par défaut pour un sous-réseau : .100 à .200 si la place le permet
    this.defaultRange = function(ip, mask)
    {
        var m = ipStringToInt(mask) >>> 0;
        var net = (ipStringToInt(ip) & m) >>> 0;
        var size = ((~m) >>> 0) - 1;      // nombre d'adresses d'hôtes utilisables
        var first = (size >= 200) ? 100 : Math.max(2, Math.floor(size / 2));
        var last = (size >= 200) ? 200 : Math.max(first, size - 1);
        return {first: ipIntToString((net + first) >>> 0), last: ipIntToString((net + last) >>> 0)};
    };

    // Applique la configuration d'une carte ; renvoie null si correcte, sinon le message d'erreur
    this.setConfig = function(pos, enabled, first, last, dns1, dns2)
    {
        if (!enabled)
        {
            configs[pos] = {enabled: false, first: null, last: null, dns1: null, dns2: null};
            leases[pos] = {};
            return null;
        }
        var info = owner.getConnectable().getIPInfo(pos);
        if ((info.getIPv4() === null) || (info.getNetmask() === null))
        {
            return _("Set the IP address of this card before enabling its DHCP server.");
        }
        if (!isValidIPv4(first) || !isValidIPv4(last) || (first === null) || (last === null))
        {
            return _("Invalid DHCP range.");
        }
        var m = ipStringToInt(info.getNetmask()) >>> 0;
        var net = (ipStringToInt(info.getIPv4()) & m) >>> 0;
        var f = ipStringToInt(first) >>> 0, l = ipStringToInt(last) >>> 0;
        var bcast = (net | (~m >>> 0)) >>> 0;
        if (((f & m) >>> 0) !== net || ((l & m) >>> 0) !== net || (f <= net) || (l >= bcast) || (f > l))
        {
            return _("The DHCP range must be inside the network of this card.");
        }
        configs[pos] = {enabled: true, first: first, last: last, dns1: dns1, dns2: dns2};
        leases[pos] = {};
        return null;
    };

    function nextFree(pos, mac)
    {
        var cfg = configs[pos];
        var table = leases[pos] || (leases[pos] = {});
        if (mac in table) { return table[mac]; }
        var own = ipStringToInt(owner.getConnectable().getIPInfo(pos).getIPv4()) >>> 0;
        var used = {};
        for (var k in table) { used[table[k]] = true; }
        for (var n = ipStringToInt(cfg.first) >>> 0; n <= (ipStringToInt(cfg.last) >>> 0); n++)
        {
            var s = ipIntToString(n);
            if ((n !== own) && !used[s]) { table[mac] = s; return s; }
        }
        return null;
    }

    // Appelée par le gestionnaire de trafic avec la carte qui a reçu la demande
    this.receiveFrom = function(message, connector)
    {
        if (message.getData().type !== "request") { return; }
        var pos = owner.getConnectable().getConnectorPos(connector);
        if (!this.isEnabled(pos)) { return; }
        var info = owner.getConnectable().getIPInfo(pos);
        if (info.getIPv4() === null) { return; }
        var ip = nextFree(pos, message.getOriginMAC());
        if (ip === null) { return; }   // plage épuisée : pas de réponse
        var cfg = configs[pos];
        var data = {ipv4: ip, dns1: cfg.dns1, dns2: cfg.dns2, gateway: info.getIPv4(), netmask: info.getNetmask(), description: "DHCP: offer"};
        var response = new Message("tcp", info.getIPv4(), ip, owner.getConnectable().getMAC(pos), message.getOriginMAC(),
                                   67, message.getOrigPort(), data, images[IMAGE_ENVELOPEDHCP]);
        connector.send(response);
    };

    this.receiveMessage = function(message)
    {
        // Sans information de carte, on ne répond pas
    };

    this.getMenuEntries = function()
    {
        return [];
    };

    this.getAppDescription = function()
    {
        var parts = [];
        for (var pos in configs)
        {
            if (configs[pos].enabled) { parts.push("LAN " + pos + ": " + configs[pos].first + " - " + configs[pos].last); }
        }
        return (parts.length > 0) ? "DHCP: " + parts.join(" / ") + "\n" : "";
    };
};
