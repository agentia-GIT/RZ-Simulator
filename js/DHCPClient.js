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

function requestDHCPInfoCommand(id) 
{
    var elem = network.getElement(id);
    elem.getApp("DHCPClient").requestInfo();
}

var DHCPClient = function(ifacepos) 
{
    var owner = null;
    var ifacepos = ifacepos;
    var menu = null;
    var apipaTimer = null;
    var APIPA_DELAY_MS = 10000;
    
    this.save = function() 
    {
        var result = {};
        result.version = 1;
        result.id = this.getId();
        result.ifacepos = ifacepos;

        return result;
    };

    this.load = function(data)
    {
    };

    this.getId = function() 
    {
        return "DHCPClient";
    };
    
    this.requestInfo = function() 
    {
        var data = {};
        data.type = "request";
        data.description = "DHCP: request";
        var message = new Message(
        "tcp",
        owner.getConnectable().getIPInfo(ifacepos).getIPv4(),
        "255.255.255.255",
        owner.getConnectable().getMAC(ifacepos),
        "FF:FF:FF:FF:FF:FF",
         getDinamycPort(),
         67,
         data,
         images[IMAGE_ENVELOPEDHCP]);
        owner.getConnectable().getTrafficManager().registerApplication(this, message.getOrigPort(), false);
        owner.getConnectable().getConnector(ifacepos).send(message);
        // Sans réponse d'un serveur DHCP, l'interface s'attribue une adresse APIPA (169.254.x.y / 16)
        if (apipaTimer !== null) { window.clearTimeout(apipaTimer); }
        apipaTimer = window.setTimeout(autoAPIPA, APIPA_DELAY_MS);
    };

    // Choisit une adresse 169.254.x.y libre (x : 1–254) et la configure sans passerelle
    function autoAPIPA()
    {
        apipaTimer = null;
        if ((owner === null) || (typeof network === "undefined") || (network.getElement(owner.id) !== owner))
        {
            return;
        }
        var info = owner.getConnectable().getIPInfo(ifacepos);
        if (info.getStatic() || ((info.getIPv4() !== null) && !IPRules.isAPIPA(info.getIPv4())))
        {
            return;   // adresse fixe ou obtenue d'un serveur DHCP : on n'y touche pas
        }
        var mac = owner.getConnectable().getMAC(ifacepos) || "";
        var seed = 0;
        for (var i = 0; i < mac.length; i++) { seed = (seed * 31 + mac.charCodeAt(i)) >>> 0; }
        for (var k = 0; k < 254 * 254; k++)
        {
            var n = (seed + k) % (254 * 254);
            var ip = "169.254." + (1 + Math.floor(n / 254)) + "." + (1 + (n % 254));
            if (!network.isIPInUse(ip, owner))
            {
                info.setIPv4(ip);
                info.setNetmask("255.255.0.0");
                info.setDNS1(null);
                info.setDNS2(null);
                info.setStatic(false);
                owner.getConnectable().getGatewayManager().setDefaultGateway(null);
                return;
            }
        }
    }
    
    this.receiveMessage = function(message) 
    {
        if (apipaTimer !== null) { window.clearTimeout(apipaTimer); apipaTimer = null; }
        owner.getConnectable().getIPInfo(ifacepos).setIPv4(message.getData().ipv4);
        owner.getConnectable().getIPInfo(ifacepos).setDNS1(message.getData().dns1);
        owner.getConnectable().getIPInfo(ifacepos).setDNS2(message.getData().dns2);
        owner.getConnectable().getGatewayManager().addGatewayInfo("0.0.0.0","0.0.0.0",message.getData().gateway);
        owner.getConnectable().getIPInfo(ifacepos).setNetmask(message.getData().netmask);
        owner.getConnectable().getIPInfo(ifacepos).setStatic(false);
    };
    
    this.setOwner = function(o) 
    {
        owner = o;
    };

    this.getIfacepos = function()
    {
        return ifacepos;
    };
    

    this.getMenuEntries = function()
    {
        var data = [];
        data[0] = {};
        data[0].img = 'img/v3i/envelope-DHCP.svg';
        data[0].text = 'Request DHCP info';
        data[0].js = 'requestDHCPInfoCommand('+owner.id+');';

        return data;
    };

        
    this.getAppDescription = function()
    {
        return "";
    };
    
};
