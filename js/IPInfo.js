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

// Notation CIDR « a.b.c.d/n » : renvoie {ip, mask, prefix} ou null si le texte n'est pas une notation CIDR valide (n de 0 à 32)
function parseCidr(text)
{
    if (typeof text !== "string") { return null; }
    var m = /^\s*([0-9.]+)\s*\/\s*(\d{1,2})\s*$/.exec(text);
    if (m === null) { return null; }
    var n = parseInt(m[2], 10);
    if ((n > 32) || !isValidIPv4(m[1])) { return null; }
    var bits = (n === 0) ? 0 : ((0xFFFFFFFF << (32 - n)) >>> 0);
    return {ip: m[1], mask: ipIntToString(bits), prefix: n};
}

// Valide une adresse IPv4 (quatre nombres décimaux de 0 à 255).
// null est accepté volontairement : il signifie « pas d'adresse ».
function isValidIPv4(ipv4) 
{
    if (ipv4 === null) 
    {
        return true;
    }
    if (typeof ipv4 !== "string") 
    {
        return false;
    }

    var parts = ipv4.split(".");
    if (parts.length !== 4) 
    {
        return false;
    }

    for (var i = 0; i < 4; i++) 
    {
        if (!/^\d{1,3}$/.test(parts[i]) || (parseInt(parts[i], 10) > 255)) 
        {
            return false;
        }
    }

    return true;
}

function ipStringToInt(ip) 
{
    var result = null;
    if (ip !== null) 
    {
        var parts = ip.split(".");
        
        result = (parseInt(parts[0], 10) << 24) | (parseInt(parts[1], 10) << 16) | (parseInt(parts[2], 10) << 8) | parseInt(parts[3], 10);
    }
    
    return result;
}

function ipIntToString(ip) 
{
    var result = null;
    
    if (ip !== null) 
    {
        var byte1 = ip & 0XFF;
        var byte2 = ip >> 8 & 0xFF;
        var byte3 = ip >> 16 & 0xFF;
        var byte4 = ip >> 24 & 0xFF;
        
        result = byte4 + "." + byte3 + "." + byte2 + "." + byte1;
    }
    
    return result;
}

// ---- Règles d'adressage IPv4 ------------------------------------------------------
// Classes : A 1–126, B 128–191, C 192–223, D 224–239 (multidiffusion), E 240–255 (réservée).
// 127.0.0.0/8 = localhost (bouclage) ; 169.254.0.0/16 = APIPA (adresse locale automatique, sans passerelle).
var IPRules =
{
    octets: function(ip)
    {
        return ip.split(".").map(function(x) { return parseInt(x, 10); });
    },

    ipClass: function(ip)
    {
        var a = IPRules.octets(ip)[0];
        if (a === 0) { return null; }
        if (a < 128) { return "A"; }
        if (a < 192) { return "B"; }
        if (a < 224) { return "C"; }
        return (a < 240) ? "D" : "E";
    },

    defaultMask: function(ip)
    {
        var cls = IPRules.ipClass(ip);
        return {A: "255.0.0.0", B: "255.255.0.0", C: "255.255.255.0"}[cls] || null;
    },

    isLoopback: function(ip)
    {
        return IPRules.octets(ip)[0] === 127;
    },

    isAPIPA: function(ip)
    {
        var o = IPRules.octets(ip);
        return (o[0] === 169) && (o[1] === 254);
    },

    isPrivate: function(ip)
    {
        var o = IPRules.octets(ip);
        return (o[0] === 10) || ((o[0] === 172) && (o[1] >= 16) && (o[1] <= 31)) || ((o[0] === 192) && (o[1] === 168));
    },

    // Une adresse que l'on peut router (ni localhost, ni APIPA, ni multidiffusion/réservée, ni 0.x.x.x)
    isRoutable: function(ip)
    {
        var o = IPRules.octets(ip);
        return (o[0] !== 0) && (o[0] < 224) && !IPRules.isLoopback(ip) && !IPRules.isAPIPA(ip);
    },

    // Un masque valide est une suite continue de 1 puis de 0 (de /1 à /32)
    isValidMask: function(mask)
    {
        if (!isValidIPv4(mask) || (mask === null)) { return false; }
        var m = ipStringToInt(mask) >>> 0;
        return (m !== 0) && (((~m >>> 0) & ((~m >>> 0) + 1)) === 0);
    },

    // Texte court décrivant une adresse (classe + usage)
    describe: function(ip)
    {
        if ((typeof ip !== "string") || !isValidIPv4(ip) || (ip === "")) { return ""; }
        var cls = IPRules.ipClass(ip);
        var txt;
        if (cls === null) { txt = _("Reserved (0.0.0.0/8)"); }
        else
        {
            txt = _("Class ") + cls;
            if (IPRules.isLoopback(ip)) { txt += " · " + _("localhost (loopback)"); }
            else if (IPRules.isAPIPA(ip)) { txt += " · APIPA"; }
            else if (cls === "D") { txt += " · " + _("multicast"); }
            else if (cls === "E") { txt += " · " + _("reserved"); }
            else { txt += " · " + (IPRules.isPrivate(ip) ? _("private") : _("public")); }
        }
        return txt;
    },

    // Contrôle d'une configuration d'interface ; renvoie null si elle est correcte, sinon le message d'erreur
    validateInterface: function(ip, mask, gateway)
    {
        if (ip === null) { return null; }
        var cls = IPRules.ipClass(ip);
        if (cls === null) { return _("0.x.x.x is not a valid host address."); }
        if (IPRules.isLoopback(ip)) { return _("127.x.x.x is reserved for localhost (loopback): it cannot be assigned to an interface."); }
        if (cls === "D") { return _("Class D addresses (224–239) are reserved for multicast."); }
        if (cls === "E") { return _("Class E addresses (240–255) are reserved."); }
        if (mask !== null)
        {
            if (!IPRules.isValidMask(mask)) { return _("Invalid network mask (a run of 1 bits followed by 0 bits is required)."); }
            var ipi = ipStringToInt(ip) >>> 0, mi = ipStringToInt(mask) >>> 0;
            var host = (ipi & ~mi) >>> 0, size = (~mi) >>> 0;
            if ((size > 1) && (host === 0)) { return _("This is the network address of the subnet, not a host address."); }
            if ((size > 1) && (host === size)) { return _("This is the broadcast address of the subnet, not a host address."); }
            if (IPRules.isAPIPA(ip) && (mask !== "255.255.0.0")) { return _("APIPA addresses (169.254.x.y) use the mask 255.255.0.0."); }
        }
        if (IPRules.isAPIPA(ip) && (gateway !== null) && (gateway !== undefined)) { return _("APIPA addresses (169.254.x.y) are link-local: no default gateway."); }
        if ((gateway !== null) && (gateway !== undefined) && !IPRules.isRoutable(gateway)) { return _("The default gateway must be a routable address."); }
        return null;
    }
};

var IPInfo = function() 
{
    var IPv4 = null;
    var DNS1 = null;
    var DNS2 = null;
    var netmask = null;
    var isStatic = false;
    
    this.save = function() 
    {
        var result = {};
        result.IPv4 = isStatic ? IPv4 : null;
        result.DNS1 = isStatic ? DNS1 : null;
        result.DNS2 = isStatic ? DNS2 : null;
        result.netmask = isStatic ? netmask : null;
        result["static"] = isStatic;
        
        return result;
    };
    
    this.load = function(data) 
    {
        if (data != null) 
        {
            IPv4 = data.IPv4;
            DNS1 = data.DNS1;
            DNS2 = data.DNS2;
            netmask = data.netmask;
            isStatic = data["static"];
        }
    };
    
    this.sameNetwork = function(ip) 
    {
        var result = false;
        if ((IPv4 !== null) && (netmask !== null) && (ip !== null) && isValidIPv4(ip)) 
        {
            var intip = ipStringToInt(ip);
            var testnetwork = intip & netmask;
            var thisnetwork = IPv4 & netmask;
            result = testnetwork === thisnetwork;
        }
        return result;
    };
    
    this.setIPv4 = function(ipv4) 
    {
        if (isValidIPv4(ipv4)) 
        {
            IPv4 = ipStringToInt(ipv4);
        }
    };
    
    this.setNetmask = function(mask) 
    {
        if (isValidIPv4(mask)) 
        {
            netmask = ipStringToInt(mask);
        }
    };
    
    this.setDNS1 = function(dns) 
    {
        if (isValidIPv4(dns)) 
        {
            DNS1 = ipStringToInt(dns);
        }
    };
    
    this.setDNS2 = function(dns) 
    {
        if (isValidIPv4(dns)) 
        {
            DNS2 = ipStringToInt(dns);
        }
    };
    
    this.setStatic = function(s) 
    {
        isStatic = s;
    };
    
    this.getIPv4 = function() 
    {
        return ipIntToString(IPv4);
    };
    
    this.getDNS1 = function() 
    {
        return ipIntToString(DNS1);
    };
    
    this.getDNS2 = function() 
    {
        return ipIntToString(DNS2);
    };
    
    this.getNetmask = function() 
    {
        return ipIntToString(netmask);
    };
    
    this.getStatic = function() 
    {
        return isStatic;
    };
};
