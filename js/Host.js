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

function editNameGroup(id)
{
    createBkDiv();
    createNameGroupDiv(id);    
}

function createNameGroupDiv(id)
{
    var host = network.getElement(id);
    var innerHTML = '<p>';
    innerHTML += '<label for="nametxt">'+_("Name:")+'</label>';
    innerHTML += '<input type="text" id="nametxt" value="'+ escapeHTML((host.getName() === null)?"":host.getName()) +'" /><br/>';
    innerHTML += '<label for="grouptxt">'+_("Group:")+'</label>';
    innerHTML += '<input type="text" id="grouptxt" value="'+ escapeHTML((host.getGroup() === null)?"":host.getGroup()) +'" />';
    innerHTML += '</p>';
    var controls = '<p>\
  <input type="button" id="save" value="'+_("Save")+'" onclick="saveNameGroup('+id+');" />\
  <input type="button" id="cancel" value="'+_("Exit")+'" onclick="cancelNameGroup();" />\
  </p>';
    var w = new UIWindow('divnamegroup', _('Edit name / group'), 400, 150, false, 1.0);
    w.setContent(innerHTML);
    w.setControls(controls);
    w.render();
}

function cancelNameGroup()
{
    uimanager.getWindow("divnamegroup").dispose();
    removeBodyDiv('divbk');    
}

function saveNameGroup(id)
{
    var host = network.getElement(id);
    var name = document.getElementById("nametxt").value;
    var group = document.getElementById("grouptxt").value;
    group = (group === "")?null:group;
    host.setName(name);
    host.setGroup(group);
    network.resolveCollisions([host]);
    uimanager.getWindow("divnamegroup").dispose();
    removeBodyDiv('divbk');    
}

// ---- Zone Internet : liste des sites et adresses IP fictifs
function editInternetSites(id)
{
    createBkDiv();
    var host = network.getElement(id);
    var html = '<table style="width:100%;font-size:0.95em;"><thead><tr><th style="text-align:left;">' + escapeHTML(_("Site or address")) + '</th><th style="text-align:left;">' + escapeHTML(_("IP address")) + '</th><th></th></tr></thead>';
    html += '<tbody id="inetlist">' + internetSitesRows(host, id) + '</tbody></table>';
    html += '<p style="margin-top:10px;"><input type="text" id="inetname" placeholder="' + escapeHTML(_("Site or address")) + '" style="width:44%;" /> ';
    html += '<input type="text" id="inetip" placeholder="' + escapeHTML(_("IP (optional)")) + '" style="width:30%;" /> ';
    html += '<input type="button" id="inetadd" value="' + escapeHTML(_("Add")) + '" onclick="inetAddSite(' + id + ');" /></p>';
    html += '<div id="inetmsg" style="min-height:1.3em;color:#b3261e;font-size:.9em;"></div>';
    html += '<div class="ns-hint">' + escapeHTML(_("These sites answer to ping from the routers linked to this Internet zone.")) + '</div>';
    var controls = '<p><input type="button" id="cancel" value="' + escapeHTML(_("Exit")) + '" onclick="closeInternetSites();" /></p>';
    var w = new UIWindow('divinternetsites', _('Internet sites'), 460, 360, false, 1.0);
    w.setContent(html);
    w.setControls(controls);
    w.render();
}

function internetSitesRows(host, id)
{
    var sites = host.getSites();
    var rows = "";
    for (var i = 0; i < sites.length; i++)
    {
        rows += '<tr><td>' + escapeHTML(sites[i].name) + '</td><td>' + escapeHTML(sites[i].ip) + '</td>';
        rows += '<td style="text-align:right;"><input type="button" value="' + escapeHTML(_("Remove")) + '" onclick="inetRemoveSite(' + id + ',' + i + ');" /></td></tr>';
    }
    if (sites.length === 0)
    {
        rows = '<tr><td colspan="3"><em>' + escapeHTML(_("No site: nothing answers.")) + '</em></td></tr>';
    }
    return rows;
}

function inetRefresh(id)
{
    var body = document.getElementById("inetlist");
    if (body !== null)
    {
        body.innerHTML = internetSitesRows(network.getElement(id), id);
    }
}

function inetAddSite(id)
{
    var host = network.getElement(id);
    var err = host.addSite(document.getElementById("inetname").value, document.getElementById("inetip").value);
    document.getElementById("inetmsg").textContent = (err === null) ? "" : err;
    if (err === null)
    {
        document.getElementById("inetname").value = "";
        document.getElementById("inetip").value = "";
        inetRefresh(id);
    }
}

function inetRemoveSite(id, index)
{
    network.getElement(id).removeSite(index);
    inetRefresh(id);
}

function closeInternetSites()
{
    uimanager.getWindow("divinternetsites").dispose();
    removeBodyDiv('divbk');
}

function networkDiagnostics(id)
{
    createBkDiv();
    createDiagnosticsDiv(id);    
}

function createDiagnosticsDiv(id)
{
    var host = network.getElement(id);
    var div = document.createElement("div");
    var innerHTML = '<p>';
    innerHTML += '<select id="ifacepos">';
    for (var i = 0; i < host.getConnectable().getConnectorNumber(); i++)
    {
        innerHTML += '<option value="'+ i +'">' + escapeHTML(host.getConnectorDesc(i)) + "</option>";
    }
    innerHTML += '</select>';
    innerHTML += '<input type="text" id="diagnosticstxt" placeholder="'+escapeHTML(_("IP or domain"))+'" />';
    innerHTML += '</p>';
    innerHTML += '<p>';
    innerHTML += '<input type="button" id="ping" value="'+_("Ping")+'" onclick="diagnosticsPing('+id+')" />';
    innerHTML += '<input type="button" id="traceroute" value="'+_("Trace Route")+'" onclick="diagnosticsTraceroute('+id+')" />';
    innerHTML += '</p>';
    innerHTML += '<div style="width:100%;height:250px;text-align:left;font-size:0.95em;font-style:italic;overflow-y:scroll;" id="diagnosticsconsole" >';
    innerHTML += host.getConnectable().getTrafficManager().getDiagnosticsInfo();
    innerHTML += '</div>';
    var controls = '<p><input type="button" id="cancel" value="'+_("Exit")+'" onclick="cancelDiagnostics();" /></p>';
    // Correction : la variable s'appelait « window » et masquait l'objet global window
    var w = new UIWindow('divdiagnostics','Network diagnostics',400,400,false,1.0);
    w.setContent(innerHTML);
    w.setControls(controls);
    w.render();
}

function diagnosticsPing(id)
{
    var host = network.getElement(id);
    var dst = document.getElementById("diagnosticstxt").value;
    var ifacepos = document.getElementById("ifacepos").value;
    host.getConnectable().getTrafficManager().ping(dst, ifacepos);
}

function diagnosticsTraceroute(id)
{
    var host = network.getElement(id);
    var dst = document.getElementById("diagnosticstxt").value;
    var ifacepos = document.getElementById("ifacepos").value;
    host.getConnectable().getTrafficManager().traceroute(dst, ifacepos);
}

function cancelDiagnostics()
{
    removeBodyDiv('divbk');    
    uimanager.getWindow("divdiagnostics").dispose();
}

function editNATTable(id) 
{
    createBkDiv();
    createNATDiv(id);
}

function createNATDiv(id) 
{
    var host = network.getElement(id);
    var div = document.createElement("div");
    
    var headers = [_("Input interface"),_("WAN Port"),_("LAN Port"),_("IP")];
    var data = host.getConnectable().getTrafficManager().getNATData();
    var uinattable = new UITable(headers,data,'nattable');
    
    var innerHTML = "";
    if (host.getType() === "router")
    {
        var chktxt = (host.getConnectable().getPerformNAT()?"checked='checked'":"");
        innerHTML += "<p>";
        innerHTML += "<input type='checkbox' id='performNAT' "+chktxt+" />";
        innerHTML += "<label for='performNAT'>"+_("Gateway mode (uses NAT).")+"</label>";
        innerHTML += "</p>";
    }
    innerHTML += '<table id="nattable" style="font-size:0.95em;width:100%;"></table>';
    var controls = '<p>\
  <input type="button" id="upload" value="'+_("Save")+'" onclick="saveNATConfig(' + id + ',\''+uinattable.getId()+'\');" />\
  <input type="button" id="cancel" value="'+_("Cancel")+'" onclick="cancelNATConfig(\''+uinattable.getId()+'\');" />\
  </p>';
    var w = new UIWindow('divnatconfig', 'Edit NAT', 700, 400, false, 1.0);
    w.setContent(innerHTML);
    w.setControls(controls);
    w.render();
    uinattable.render();
}

function cancelNATConfig(uitableid) 
{
    uimanager.getWindow("divnatconfig").dispose();
    removeBodyDiv('divbk');
    uitables[uitableid].dispose();
}

function saveNATConfig(id, uitableid) 
{
    var host = network.getElement(id);
    host.getConnectable().getTrafficManager().removeFixedNATData();
    var data = uitables[uitableid].getData();
    for (var i = 0; i < data.length; i++)
    {
        host.getConnectable().getTrafficManager().addNATEntry(data[i][2],data[i][1],data[i][3],data[i][0],true);
    }
    var performNAT = document.getElementById("performNAT");
    if (performNAT !== null)
    {
        host.getConnectable().setPerformNAT(performNAT.checked);
    };
    uimanager.getWindow("divnatconfig").dispose();
    removeBodyDiv('divbk');
    uitables[uitableid].dispose();
}

function editIpInfo(id, pos) 
{
    if (network.getElement(id).getType() === "firewall")
    {
        editFirewallCard(id, pos);
        return;
    }
    createBkDiv();
    createIpDiv(id, pos);
}

function createIpDiv(id, pos) 
{
    var host = network.getElement(id);
    var connectable = host.getConnectable();
    var ipinfo = connectable.getIPInfo(pos);
    
    var ip = ipinfo.getIPv4() !== null?ipinfo.getIPv4():"";
    var nm = ipinfo.getNetmask() !== null?ipinfo.getNetmask():"255.255.255.0";
    var dns1 = ipinfo.getDNS1() !== null?ipinfo.getDNS1():"";
    var dns2 = ipinfo.getDNS2() !== null?ipinfo.getDNS2():"";
    // Ordinateurs, portables et serveurs : la passerelle par défaut se règle ici (entre le masque et les DNS)
    var withGateway = host.hasGatewayInIpInfo();
    var gw = "";
    if (withGateway && (connectable.getGatewayManager().getDefaultGateway() !== null))
    {
        gw = connectable.getGatewayManager().getDefaultGateway();
    }
    
    // Routeur, port WAN : case à cocher « IP publique fictive » (adresse publique + passerelle attribuées automatiquement)
    var isWanPort = (host.getType() === "router") && (pos === ROUTER_WAN);
    var innerHTML = '';
    if (isWanPort)
    {
        innerHTML += '<p class="ns-publicip"><input type="checkbox" id="publicip" onchange="togglePublicIp(' + id + ');"' + (host.hasPublicIP() ? ' checked="checked"' : '') + ' />';
        innerHTML += '<label for="publicip">' + _("Get a fictitious public IP (so that pings to Internet succeed)") + '</label></p>';
    }
    innerHTML += '<label for="ip">'+_("IP Address:")+'</label>';
    // Sauf carte WAN d'un routeur : l'adresse peut être saisie en notation CIDR (a.b.c.d/n), le masque se remplit tout seul
    var allowCidr = !isWanPort;
    // Cartes LAN d'un routeur : case « Activer » (désactivée = pas d'adresse, carte absente du graphique)
    var lanCard = (host.getType() === "router") && !isWanPort;
    if (lanCard)
    {
        innerHTML += '<p class="ns-publicip"><input type="checkbox" id="cardon"' + (ipinfo.getIPv4() !== null ? ' checked="checked"' : '') + ' onchange="toggleCardEnabled();" />';
        innerHTML += '<label for="cardon">' + _("Enable this card") + '</label></p>';
    }
    innerHTML += '<input id="ip" type="text" value="'+ escapeHTML(ip) +'" oninput="ipClassHint();"' + (allowCidr ? ' data-cidr="1" placeholder="192.168.1.10 ou 192.168.1.10/24"' : '') + ' /><br/>';
    innerHTML += '<div id="ipclass" class="ns-ipclass">' + escapeHTML(IPRules.describe(ip)) + '</div>';
    innerHTML += '<label for="nm">'+_("Network Mask:")+'</label>';
    innerHTML += '<input id="nm" type="text" value="'+ escapeHTML(nm) +'" oninput="this.setAttribute(\'data-user\', \'1\');" /><br/>';
    if (withGateway)
    {
        innerHTML += '<label for="gw">'+_("Default gateway:")+'</label>';
        innerHTML += '<input id="gw" type="text" value="'+ escapeHTML(gw) +'" /><br/>';
    }
    if (isWanPort)
    {
        innerHTML += '<div id="publicgw" class="ns-ipclass"></div><input id="pubgw" type="hidden" value="" />';
    }
    innerHTML += '<label for="dns1">'+_("DNS 1:")+'</label>';
    innerHTML += '<input id="dns1" type="text" value="'+ escapeHTML(dns1) +'" /><br/>';
    innerHTML += '<label for="dns2">'+_("DNS 2:")+'</label>';
    innerHTML += '<input id="dns2" type="text" value="'+ escapeHTML(dns2) +'" /><br/>';
    var controls = '<p>\
  <input type="button" id="upload" value="'+_("Save")+'" onclick="saveIpInfo('+id+','+pos+');" />\
  <input type="button" id="cancel" value="'+_("Cancel")+'" onclick="cancelIpInfo();" />\
  </p>';
    // Routeur : le titre précise l'interface (WAN = case « IP publique fictive », LAN = adresse du réseau local)
    var w = new UIWindow('divipinfo', (host.getType() === "router") ? "Edit IP Info - " + host.getConnectorDesc(pos) : 'Edit IP Info', 400, (withGateway ? 230 : 180) + (lanCard ? 40 : 0), false, 1.0);
    // Rendu puis état initial des champs (case « IP publique »)
    w.setContent(innerHTML);
    w.setControls(controls);
    w.render();
    if (isWanPort) { togglePublicIp(id, true); }
    if (lanCard) { toggleCardEnabled(); }
}

// Affiche la classe / le type de l'adresse saisie et propose le masque par défaut de la classe
// Firewall : configuration d'une carte (WAN en lecture seule / LAN : adresse + serveur DHCP en option)
function editFirewallCard(id, pos)
{
    var host = network.getElement(id);
    var info = host.getConnectable().getIPInfo(pos);
    var app = host.getApp("FirewallDHCP");
    var html = "";
    var controls;
    if (pos === ROUTER_WAN)
    {
        var gw = host.getConnectable().getGatewayManager().getDefaultGateway();
        html += "<p><b>" + escapeHTML(_("DHCP (automatic)")) + "</b></p>";
        html += "<label>" + _("IP Address:") + "</label><input type='text' disabled='disabled' value='" + escapeHTML(info.getIPv4() === null ? "-" : info.getIPv4()) + "' /><br/>";
        html += "<label>" + _("Network Mask:") + "</label><input type='text' disabled='disabled' value='" + escapeHTML(info.getNetmask() === null ? "-" : info.getNetmask()) + "' /><br/>";
        html += "<label>" + _("Default gateway:") + "</label><input type='text' disabled='disabled' value='" + escapeHTML(gw === null ? "-" : gw) + "' /><br/>";
        html += "<p class='ns-ipclass'>" + escapeHTML(info.getIPv4() === null ? _("Link the WAN card to the Internet zone to get an address.") : IPRules.describe(info.getIPv4())) + "</p>";
        controls = '<p><input type="button" id="cancel" value="' + _("Exit") + '" onclick="cancelIpInfo();" /></p>';
    }
    else
    {
        var ip = (info.getIPv4() === null) ? "" : info.getIPv4();
        var nm = (info.getNetmask() === null) ? "255.255.255.0" : info.getNetmask();
        var cfg = app.getConfig(pos);
        var enabled = (cfg !== null) && cfg.enabled;
        var range = (ip !== "") ? app.defaultRange(ip, nm) : {first: "", last: ""};
        html += '<p class="ns-publicip"><input type="checkbox" id="cardon"' + (ip !== "" ? ' checked="checked"' : '') + ' onchange="toggleCardEnabled();" />';
        html += '<label for="cardon">' + _("Enable this card") + '</label></p>';
        html += '<label for="ip">' + _("IP Address:") + '</label><input id="ip" type="text" value="' + escapeHTML(ip) + '" oninput="ipClassHint();" data-cidr="1" placeholder="192.168.1.1 ou 192.168.1.1/24" /><br/>';
        html += '<div id="ipclass" class="ns-ipclass">' + escapeHTML(IPRules.describe(ip)) + '</div>';
        html += '<label for="nm">' + _("Network Mask:") + '</label><input id="nm" type="text" value="' + escapeHTML(nm) + '" oninput="this.setAttribute(\'data-user\', \'1\');" /><br/>';
        html += '<p class="ns-publicip"><input type="checkbox" id="fwdhcp"' + (enabled ? ' checked="checked"' : '') + ' onchange="toggleFirewallDhcp();" />';
        html += '<label for="fwdhcp">' + _("DHCP server on this card") + '</label></p>';
        html += '<div id="fwdhcpfields">';
        html += '<label for="fwfirst">' + _("First address:") + '</label><input id="fwfirst" type="text" value="' + escapeHTML(enabled ? cfg.first : range.first) + '" /><br/>';
        html += '<label for="fwlast">' + _("Last address:") + '</label><input id="fwlast" type="text" value="' + escapeHTML(enabled ? cfg.last : range.last) + '" /><br/>';
        html += '<label for="fwdns1">' + _("DNS 1:") + '</label><input id="fwdns1" type="text" value="' + escapeHTML(enabled && cfg.dns1 ? cfg.dns1 : "") + '" /><br/>';
        html += '<label for="fwdns2">' + _("DNS 2:") + '</label><input id="fwdns2" type="text" value="' + escapeHTML(enabled && cfg.dns2 ? cfg.dns2 : "") + '" /><br/>';
        html += '</div>';
        controls = '<p><input type="button" id="upload" value="' + _("Save") + '" onclick="saveFirewallCard(' + id + ',' + pos + ');" />' +
                   '<input type="button" id="cancel" value="' + _("Cancel") + '" onclick="cancelIpInfo();" /></p>';
    }
    createBkDiv();
    var w = new UIWindow('divipinfo', "Edit IP Info - " + host.getConnectorDesc(pos), 400, 380, false, 1.0);
    w.setContent(html);
    w.setControls(controls);
    w.render();
    if (pos !== ROUTER_WAN) { toggleFirewallDhcp(); toggleCardEnabled(); }
}

// Case « Activer cette carte » : décochée, tous les champs de la carte sont grisés
function toggleCardEnabled()
{
    var box = document.getElementById("cardon");
    if (box === null) { return; }
    var area = document.getElementById("divipinfo");
    var inputs = (area !== null) ? area.getElementsByTagName("input") : document.getElementsByTagName("input");
    for (var i = 0; i < inputs.length; i++)
    {
        if ((inputs[i].type === "text") && (inputs[i].id !== "")) { inputs[i].disabled = !box.checked; }
    }
    if ((document.getElementById("fwdhcp") !== null))
    {
        document.getElementById("fwdhcp").disabled = !box.checked;
        if (box.checked) { toggleFirewallDhcp(); }
    }
    if (box.checked && (document.getElementById("ip") !== null)) { document.getElementById("ip").focus(); }
}

function toggleFirewallDhcp()
{
    var on = document.getElementById("fwdhcp").checked;
    var fields = document.getElementById("fwdhcpfields").getElementsByTagName("input");
    for (var i = 0; i < fields.length; i++) { fields[i].disabled = !on; }
}

function saveFirewallCard(id, pos)
{
    var host = network.getElement(id);
    var app = host.getApp("FirewallDHCP");
    // Carte désactivée : adresse et serveur DHCP effacés, la carte disparaît du graphique
    if (!document.getElementById("cardon").checked)
    {
        var off = host.getConnectable().getIPInfo(pos);
        off.setIPv4(null); off.setNetmask(null); off.setStatic(false);
        app.setConfig(pos, false, null, null, null, null);
        cancelIpInfo();
        return;
    }
    var ip = document.getElementById("ip").value.trim();
    var nm = document.getElementById("nm").value.trim();
    if (ip.indexOf("/") >= 0)
    {
        var cidr = parseCidr(ip);
        if (cidr === null)
        {
            alert(_("Invalid CIDR notation. Use the format 192.168.1.10/24 (prefix from 0 to 32)"));
            return;
        }
        ip = cidr.ip; nm = cidr.mask;
    }
    if ((ip === "") || !isValidIPv4(ip) || !isValidIPv4(nm) || (nm === ""))
    {
        alert(_("Invalid IPv4 address. Use the format 192.168.1.10"));
        return;
    }
    var err = IPRules.validateInterface(ip, nm, null);
    if (err === null)
    {
        var clash = host.networkConflict(pos, ip, nm);
        if (clash >= 0)
        {
            err = _("Each card of the firewall needs its own network: this one overlaps the network of ") + host.getConnectorDesc(clash) + ".";
        }
    }
    if (err === null)
    {
        var wasEnabled = app.isEnabled(pos);
        var on = document.getElementById("fwdhcp").checked;
        var oldIp = host.getConnectable().getIPInfo(pos).getIPv4(), oldNm = host.getConnectable().getIPInfo(pos).getNetmask();
        var info = host.getConnectable().getIPInfo(pos);
        info.setIPv4(ip); info.setNetmask(nm); info.setStatic(true);
        var first = document.getElementById("fwfirst").value.trim(), last = document.getElementById("fwlast").value.trim();
        if (on && (first === "") && (last === ""))
        {
            // Plage laissée vide (carte sans adresse au départ) : plage par défaut du réseau saisi
            var dr = app.defaultRange(ip, nm);
            first = dr.first; last = dr.last;
        }
        err = app.setConfig(pos, on, first, last,
            document.getElementById("fwdns1").value.trim() || null, document.getElementById("fwdns2").value.trim() || null);
        if (err !== null)
        {
            // Annule la modification d'adresse si le serveur DHCP est incohérent
            info.setIPv4(oldIp); info.setNetmask(oldNm);
            if (oldIp === null) { info.setStatic(false); }
        }
    }
    if (err !== null)
    {
        alert(err);
        return;
    }
    cancelIpInfo();
}

function ipClassHint()
{
    var ipf = document.getElementById("ip"), hint = document.getElementById("ipclass"), nm = document.getElementById("nm");
    if ((ipf === null) || (hint === null)) { return; }
    var v = ipf.value.trim();
    // Notation CIDR : remplit automatiquement le masque correspondant
    if ((ipf.getAttribute("data-cidr") === "1") && (v.indexOf("/") >= 0))
    {
        var c = parseCidr(v);
        if (c !== null)
        {
            if (nm !== null) { nm.value = c.mask; nm.setAttribute("data-user", "1"); }
            hint.textContent = IPRules.describe(c.ip) + " · /" + c.prefix + " = " + c.mask;
        }
        else { hint.textContent = ""; }
        return;
    }
    var ok = (v !== "") && isValidIPv4(v);
    hint.textContent = ok ? IPRules.describe(v) : "";
    if (ok && (nm !== null) && (nm.getAttribute("data-user") !== "1"))
    {
        var dm = IPRules.defaultMask(v);
        if (dm !== null) { nm.value = dm; }
    }
}

// Case « IP publique fictive » : renseigne (et verrouille) l'adresse, le masque et la passerelle
function togglePublicIp(id, init)
{
    var host = network.getElement(id);
    var box = document.getElementById("publicip");
    if ((host === null) || (box === null)) { return; }
    var ipf = document.getElementById("ip"), nm = document.getElementById("nm");
    var gwInfo = document.getElementById("publicgw"), gwHidden = document.getElementById("pubgw");
    var on = box.checked;
    if (on)
    {
        var cfg = host.fictivePublicConfig();
        var keep = (init === true) && host.hasPublicIP() && (ipf.value !== "");
        nm.setAttribute("data-user", "1");   // le masque fourni n'est pas remplacé par celui de la classe
        if (!keep) { ipf.value = cfg.ip; nm.value = cfg.mask; }
        var current = host.getConnectable().getGatewayManager().getDefaultGateway();
        gwHidden.value = (keep && current) ? current : cfg.gateway;
        gwInfo.textContent = _("Default gateway:") + " " + gwHidden.value;
    }
    else
    {
        gwHidden.value = "";
        gwInfo.textContent = "";
    }
    ipf.disabled = on;
    nm.disabled = on;
    ipClassHint();
}

function saveIpInfo(id, pos) 
{
    var host = network.getElement(id);
    
    var cardBox = document.getElementById("cardon");
    if ((cardBox !== null) && !cardBox.checked)
    {
        // Carte LAN désactivée : adresse effacée (la carte n'apparaît plus sur le graphique)
        var offInfo = host.getConnectable().getIPInfo(pos);
        offInfo.setIPv4(null); offInfo.setNetmask(null); offInfo.setStatic(false);
        uimanager.getWindow("divipinfo").dispose();
        removeBodyDiv('divbk');
        return;
    }
    var ipv4 = document.getElementById("ip").value.trim();
    var netmask = document.getElementById("nm").value;
    // Notation CIDR (champs qui l'acceptent) : l'adresse et le masque sont déduits de « a.b.c.d/n »
    if (document.getElementById("ip").getAttribute("data-cidr") === "1")
    {
        if (ipv4.indexOf("/") >= 0)
        {
            var cidr = parseCidr(ipv4);
            if (cidr === null)
            {
                alert(_("Invalid CIDR notation. Use the format 192.168.1.10/24 (prefix from 0 to 32)"));
                return;
            }
            ipv4 = cidr.ip;
            netmask = cidr.mask;
        }
    }
    var gwfield = document.getElementById("gw");
    var gateway = (gwfield !== null) ? gwfield.value : null;
    var dns1 = document.getElementById("dns1").value;
    var dns2 = document.getElementById("dns2").value;

    ipv4 = ipv4 === ""?null:ipv4;
    netmask = netmask === ""?null:netmask;
    gateway = gateway === ""?null:gateway;
    dns1 = dns1 === ""?null:dns1;
    dns2 = dns2 === ""?null:dns2;

    // Correction : une adresse invalide était ignorée en silence. On prévient l'utilisateur.
    if (!isValidIPv4(ipv4) || !isValidIPv4(netmask) || !isValidIPv4(gateway) || !isValidIPv4(dns1) || !isValidIPv4(dns2))
    {
        alert(_("Invalid IPv4 address. Use the format 192.168.1.10"));
        return;
    }
    // Règles d'adressage : classes, localhost, APIPA, masque, adresses réseau / diffusion
    var ipError = IPRules.validateInterface(ipv4, netmask, gateway);
    if (ipError !== null)
    {
        alert(ipError);
        return;
    }
    // Une passerelle hors du réseau est possible (exercices de diagnostic) : on prévient seulement
    if ((gateway !== null) && (ipv4 !== null) && (netmask !== null) &&
        ((ipStringToInt(gateway) & ipStringToInt(netmask)) !== (ipStringToInt(ipv4) & ipStringToInt(netmask))) &&
        !confirm(_("The default gateway is not in the same network as the IP address. Save anyway?")))
    {
        return;
    }
    var publicBox = document.getElementById("publicip");
    var publicGw = null;
    if (publicBox !== null)
    {
        host.setPublicIP(publicBox.checked);
        if (publicBox.checked) { publicGw = document.getElementById("pubgw").value; }
    }
    
    host.getConnectable().getIPInfo(pos).setIPv4(ipv4);
    host.getConnectable().getIPInfo(pos).setNetmask(netmask);
    host.getConnectable().getIPInfo(pos).setDNS1(dns1);
    host.getConnectable().getIPInfo(pos).setDNS2(dns2);
    host.getConnectable().getIPInfo(pos).setStatic(true);
    if (gwfield !== null)
    {
        host.getConnectable().getGatewayManager().setDefaultGateway(gateway);
    }
    if (publicGw !== null)
    {
        // IP publique fictive : la passerelle fait partie de la même plage et mène à la zone Internet
        host.getConnectable().getGatewayManager().setDefaultGateway(publicGw);
    }

    uimanager.getWindow("divipinfo").dispose();
    removeBodyDiv('divbk');
}

function cancelIpInfo() 
{
    uimanager.getWindow("divipinfo").dispose();
    removeBodyDiv('divbk');
}

var Host = function(type, ports) 
{
    this.id = getNextID();
    var type = type;
    var connectable = null;
    var drawable = null;
    var _self = this;
    var ports = ports;
    var menu = null;
    var name = (type === "internet") ? "Internet" : (type + " " + this.id);
    var group = null;
    // Paramètres Wi-Fi : borne = réseau diffusé ; ordinateur / imprimante = profil de connexion
    var wifi = (type === "accesspoint") ? {enabled: true, ssid: "RZ-WiFi", security: "wpa2", key: "rzsimulator", channel: 6, band: "2.4"} : {ssid: "", key: ""};
    
    var apps = {};

    // Zone Internet : sites et adresses fictifs qui répondent au ping (par défaut Google.com et 8.8.8.8)
    var sites = (type === "internet") ? [{name: "Google.com", ip: "142.250.74.46"}, {name: "8.8.8.8", ip: "8.8.8.8"}] : [];

    this.getSites = function()
    {
        return sites.map(function(x) { return {name: x.name, ip: x.ip}; });
    };

    this.findSiteByIP = function(ip)
    {
        for (var i = 0; i < sites.length; i++)
        {
            if (sites[i].ip === ip) { return sites[i]; }
        }
        return null;
    };

    this.findSiteByName = function(n)
    {
        var low = String(n).trim().toLowerCase();
        for (var i = 0; i < sites.length; i++)
        {
            if (sites[i].name.toLowerCase() === low) { return sites[i]; }
        }
        return null;
    };

    // Adresse IP fictive stable (dérivée du nom), dans une plage publique, jamais déjà utilisée
    function fictiveIP(siteName)
    {
        var h = 5381;
        for (var i = 0; i < siteName.length; i++)
        {
            h = ((h * 33) ^ siteName.charCodeAt(i)) >>> 0;
        }
        var a = 34 + (h % 66);
        var b = (h >>> 8) & 255;
        var c = (h >>> 16) & 255;
        var d = 1 + ((h >>> 24) % 253);
        var ip = a + "." + b + "." + c + "." + d;
        while (_self.findSiteByIP(ip) !== null)
        {
            d = (d % 253) + 1;
            ip = a + "." + b + "." + c + "." + d;
        }
        return ip;
    }

    // Retourne null si l'ajout est accepté, sinon le message d'erreur
    this.addSite = function(siteName, siteIp)
    {
        siteName = String(siteName === null || siteName === undefined ? "" : siteName).trim().substring(0, 80);
        siteIp = String(siteIp === null || siteIp === undefined ? "" : siteIp).trim();
        if (siteName === "")
        {
            return _("Enter a site name or an IP address.");
        }
        if (/[\s<>"'&]/.test(siteName))
        {
            return _("Invalid name.");
        }
        var ip;
        if (isValidIPv4(siteName))
        {
            ip = siteName;
        }
        else if (siteIp !== "")
        {
            if (!isValidIPv4(siteIp))
            {
                return _("Invalid IP address.");
            }
            ip = siteIp;
        }
        else
        {
            ip = null;
        }
        if (_self.findSiteByName(siteName) !== null)
        {
            return _("This site is already in the list.");
        }
        if ((ip !== null) && (_self.findSiteByIP(ip) !== null))
        {
            return _("This IP address is already in the list.");
        }
        sites.push({name: siteName, ip: (ip !== null) ? ip : fictiveIP(siteName)});
        return null;
    };

    this.removeSite = function(index)
    {
        if ((index >= 0) && (index < sites.length))
        {
            sites.splice(index, 1);
        }
    };

    this.save = function() 
    {
        var result = {};
        result.version = 1;
        result.id = this.id;
        result.type = type;
        result.drawable = drawable.save();
        result.connectable = connectable.save();
        result.ports = (type === "internet") ? connectable.getConnectorNumber() : ports;
        if (type === "internet")
        {
            result.sites = _self.getSites();
        }
        result.apps = [];
        result.name = name;
        result.group = group;
        result.wifi = wifi;
        result.publicIP = publicIP;
        
        for (var id in apps) 
        {
            var data = {};
            data.app = apps[id].app.save();
            data.port = apps[id].port;
            data.fixed = apps[id].fixed;
            data.type = id;
            data.ifacepos = apps[id].app.getIfacepos();
            result.apps.push(data);
        }
        
        return result;
    };
    
    this.load = function(data) 
    {
        this.id = data.id;
        type = data.type;
        drawable.load(data.drawable);
        switch (type) 
        {
            case "computer":
                drawable.setImage(network.getImages()[IMAGE_COMPUTER]);
                break;
            case "laptop":
                drawable.setImage(network.getImages()[IMAGE_LAPTOP]);
                break;
            case "dhcpserver":
                drawable.setImage(network.getImages()[IMAGE_SERVERDHCP]);
                break;
            case "dnsserver":
                drawable.setImage(network.getImages()[IMAGE_SERVERDNS]);
                break;
            case "httpserver":
                drawable.setImage(network.getImages()[IMAGE_SERVERWEB]);
                break;
            case "router":
                drawable.setImage(network.getImages()[IMAGE_ROUTER]);
                break;
            case "firewall":
                drawable.setImage(network.getImages()[IMAGE_FIREWALL]);
                break;
            case "switch":
                drawable.setImage(network.getImages()[IMAGE_SWITCH]);
                break;
            case "printer":
                drawable.setImage(network.getImages()[IMAGE_PRINTER]);
                break;
            case "accesspoint":
                drawable.setImage(network.getImages()[IMAGE_ACCESSPOINT]);
                break;
            case "internet":
                drawable.setImage(network.getImages()[IMAGE_CLOUD]);
                if (Array.isArray(data.sites))
                {
                    sites = [];
                    for (var si = 0; si < data.sites.length; si++)
                    {
                        if (data.sites[si] && (typeof data.sites[si].name === "string") && (typeof data.sites[si].ip === "string") && isValidIPv4(data.sites[si].ip))
                        {
                            sites.push({name: data.sites[si].name.substring(0, 80), ip: data.sites[si].ip});
                        }
                    }
                }
                break;
        }
        publicIP = (data.publicIP === true);
        if (data.wifi && (typeof data.wifi === "object"))
        {
            _self.setWifi(data.wifi);
        }
        connectable.load(data.connectable);
        if (type === "accesspoint")
        {
            // Fichiers créés avant la v1.7 : la borne n'avait pas d'adresse IP
            connectable.enableSharedIP();
        }
        if (data.apps) 
        {
            for (var i = 0; i < data.apps.length; i++) 
            {
                // Correction de sécurité : eval() sur le contenu d'un fichier chargé permettait
                // d'exécuter du code arbitraire. On n'accepte que les applications connues.
                var AppConstructor = Host.getApplicationConstructor(data.apps[i].type);
                if (!AppConstructor)
                {
                    continue;
                }
                var app = new AppConstructor(data.apps[i].ifacepos);
                app.load(data.apps[i].app);
                this.addApp(app, data.apps[i].port, data.apps[i].fixed);
            }
        }

        // Réseaux sauvegardés avec une version antérieure : les ordinateurs reçoivent le client d'impression
        if (((type === "computer") || (type === "laptop")) && (this.getApp("PrintClient") === null))
        {
            this.addApp(new PrintClient(0), -1, false);
        }

        if (data.name)
        {
            this.setName(data.name);
        }
        if (data.group)
        {
            group = data.group;
        }

        redoMenu();
    };
    
    function init() 
    {
        switch (type) 
        {
            case "router":
            case "firewall":
                connectable = new Connectable(_self, MACMODE_UNIQUE, IPMODE_UNIQUE, true, true);
                break;
            case "switch":
                connectable = new Connectable(_self, MACMODE_SHARED, IPMODE_NOIP, false, false);
                break;
            case "internet":
                // Zone Internet : une interface par routeur relié (sans limite), sans adresse IP propre
                connectable = new Connectable(_self, MACMODE_UNIQUE, IPMODE_NOIP, false, false);
                break;
            case "accesspoint":
                // Une borne Wi-Fi est un pont de niveau 2 (comme un switch) avec une adresse IP de
                // gestion sur son LAN : une seule adresse partagée par tous ses ports
                connectable = new Connectable(_self, MACMODE_SHARED, IPMODE_SHARED, false, false);
                break;
            default:
                connectable = new Connectable(_self, MACMODE_UNIQUE, IPMODE_UNIQUE, true, false);
                break;
        }
        for (var i = 0; i < ports; i++) 
        {
            var connector = new Connector(connectable);
        }
        drawable = new Drawable(_self);
        drawable.addObserver(_self);
        menu = new UIMenu(name, 0, 0, false);
        addStaticMenu();
        uimanager.addMenu(menu);
    }

    this.setName = function(n)
    {
        name = n;
        redoMenu();
    };
    
    this.setGroup = function(g)
    {
        group = g;
    };

    this.getName = function()
    {
        return name;
    };
    
    this.getGroup = function()
    {
        return group;
    };
    
    // Ordinateurs, portables et serveurs : la passerelle par défaut est dans la fenêtre des infos IP
    this.hasGatewayInIpInfo = function()
    {
        return (type === "computer") || (type === "laptop") || (type === "dhcpserver") || (type === "dnsserver") || (type === "httpserver");
    };

    // Un portable est le seul poste qui se connecte en Wi-Fi (avec les imprimantes)
    this.isWifiStation = function()
    {
        return (type === "laptop") || (type === "printer");
    };

    // Anciens fichiers : un ordinateur relié en Wi-Fi devient un portable
    this.becomeLaptop = function()
    {
        if (type !== "computer")
        {
            return;
        }
        type = "laptop";
        drawable.setImage(network.getImages()[IMAGE_LAPTOP]);
        redoMenu();
    };

    this.getConnectorDesc = function(i) 
    {
        var result = _("Interface ") + i;
        if (type === "router") 
        {
            result = (i === ROUTER_WAN) ? "WAN" : "LAN";
        }
        else if (type === "firewall")
        {
            result = (i === ROUTER_WAN) ? "WAN" : "LAN " + i;
        }
        else if (type === "accesspoint")
        {
            result = (i === 0) ? "LAN (Ethernet)" : "Wi-Fi " + i;
        }
        else if (type === "switch")
        {
            result = _("Port ") + (i + 1);
        }
        else if (type === "internet")
        {
            result = _("Link ") + (i + 1);
        }
        
        return result;
    };

    // Port radio d'une borne Wi-Fi (le port 0 est la liaison filaire vers le réseau)
    this.isWirelessPort = function(i)
    {
        return (type === "accesspoint") && (i > 0);
    };

    this.getWifi = function()
    {
        return wifi;
    };

    // Les valeurs viennent de formulaires ou de fichiers : on les contrôle systématiquement
    this.setWifi = function(w)
    {
        var text = function(v, max) { return String(v === null || v === undefined ? "" : v).substring(0, max); };
        if (type === "accesspoint")
        {
            wifi.enabled = (w.enabled !== false);
            wifi.ssid = text(w.ssid, 32);
            wifi.security = (w.security === "open" || w.security === "wpa3") ? w.security : "wpa2";
            wifi.key = text(w.key, 63);
            wifi.band = (w.band === "5") ? "5" : "2.4";
            var ch = parseInt(w.channel, 10);
            wifi.channel = isNaN(ch) ? (wifi.band === "5" ? 36 : 6) : ch;
        }
        else
        {
            wifi.ssid = text(w.ssid, 32);
            wifi.key = text(w.key, 63);
        }
        redoMenu();
    };

    // Borne Wi-Fi à laquelle l'équipement est relié (ou null)
    this.getWirelessAP = function()
    {
        var c = connectable.getConnector(0);
        if ((type === "accesspoint") || (c === undefined) || (c === null) || !c.isConnected())
        {
            return null;
        }
        var other = c.getConnectedConnector();
        var oh = other.getConnectable().getOwner();
        return oh.isWirelessPort(other.getConnectable().getConnectorPos(other)) ? oh : null;
    };

    // Équipements reliés en Wi-Fi à cette borne
    this.getStations = function()
    {
        var result = [];
        for (var i = 1; (type === "accesspoint") && (i < connectable.getConnectorNumber()); i++)
        {
            var c = connectable.getConnector(i);
            if (c.isConnected())
            {
                result.push(c.getConnectedConnector().getConnectable().getOwner());
            }
        }
        return result;
    };
    
    function addStaticMenu() 
    {
        menu.addEntry("img/v3i/delete.svg", "Delete element", "deleteSelected();");
        menu.addEntry("img/v3i/edit.svg", "Edit Name / Group", "editNameGroup(" + _self.id + ");");            
        menu.addEntry("img/v3i/link.svg", "Create Link", "createLinkAction();");
        if (connectable.getIpMode() !== IPMODE_NOIP) 
        {
            menu.addEntry("img/v3i/inspect.svg", "Network diagnostics", "networkDiagnostics(" + _self.id + ");");
            if (!_self.hasGatewayInIpInfo() && (type !== "firewall"))
            {
                // Routeurs, imprimantes, bornes : routes statiques. Les postes règlent leur passerelle dans les infos IP.
                menu.addEntry("img/v3i/edit.svg", "Edit Gateways", "editGateways(" + _self.id + ");");
            }
        }
        
        if (connectable.getIpMode() === IPMODE_UNIQUE) 
        {
            for (var i = 0; i < connectable.getConnectorNumber(); i++) 
            {
                menu.addEntry("img/v3i/edit.svg", "Edit IP Info - " + _self.getConnectorDesc(i), "editIpInfo(" + _self.id + "," + i + ");");
            }
        }

        if (type === "router")
        {
            menu.addEntry("img/v3i/edit.svg", "Edit NAT table", "editNATTable(" + _self.id + ");");
        }
        if (type === "internet")
        {
            menu.addEntry("img/v3i/edit.svg", "Edit Internet sites", "editInternetSites(" + _self.id + ");");
        }
        if (type === "switch")
        {
            menu.addEntry("img/v3i/inspect.svg", "Ports and MAC table", "showSwitchTable(" + _self.id + ");");
        }
        if (type === "accesspoint")
        {
            menu.addEntry("img/v3i/edit.svg", "Edit IP Info - LAN", "editIpInfo(" + _self.id + ",0);");
            menu.addEntry("img/v3i/wifi.svg", "Wi-Fi settings", "editWifiSettings(" + _self.id + ");");
            menu.addEntry("img/v3i/inspect.svg", "Connected stations", "showWifiStations(" + _self.id + ");");
        }
        if ((type === "laptop") || (type === "printer"))
        {
            menu.addEntry("img/v3i/wifi.svg", "Wi-Fi connection", "editWifiClient(" + _self.id + ");");
        }
    }
    
    this.drawableChanged = function() 
    {
        var rect = drawable.getRect();
        
        menu.setPos(rect.x + rect.width, rect.y);
    };
    
    function redoMenu() 
    {
        menu.purge();
        menu.setDescription(name);
        
        addStaticMenu();
        
        for (var id in apps) 
        {
            var app = apps[id];
            var entries = app.app.getMenuEntries();
            for (var i = 0; i < entries.length; i++) 
            {
                menu.addEntry(entries[i].img, entries[i].text, entries[i].js);
            }
        }
    }
    
    this.addApp = function(app, port, fixed) 
    {
        apps[app.getId()] = {};
        apps[app.getId()].app = app;
        apps[app.getId()].port = port;
        apps[app.getId()].fixed = fixed;
        app.setOwner(_self);
        if (fixed) 
        {
            connectable.getTrafficManager().registerApplication(app, port, true);
        }
        
        redoMenu();
    };
    
    this.getAppNames = function(id) 
    {
        return Object.keys(apps);
    };
    
    this.getApp = function(id) 
    {
        var result = null;
        
        if (id in apps) 
        {
            result = apps[id].app;
        }
        
        return result;
    };
    
    this.getConnectable = function() 
    {
        return connectable;
    };
    
    // Retour visuel d'un ping / traceroute sur n'importe quel objet (pastille verte = réussi, rouge = échec)
    var inetStatus = null;
    var INET_STATUS_MS = 2600;
    var publicIP = false;

    // Routeur : adresse publique fictive attribuée automatiquement côté WAN
    this.hasPublicIP = function() { return publicIP; };
    this.setPublicIP = function(v) { publicIP = (v === true); };

    // Firewall : un réseau de ses cartes ne doit pas chevaucher celui d'une autre carte
    this.networkConflict = function(pos, ip, mask)
    {
        var m1 = ipStringToInt(mask) >>> 0, a1 = ipStringToInt(ip) >>> 0;
        for (var k = 0; k < connectable.getConnectorNumber(); k++)
        {
            var info = connectable.getIPInfo(k);
            if ((k === pos) || (info.getIPv4() === null) || (info.getNetmask() === null)) { continue; }
            var m2 = ipStringToInt(info.getNetmask()) >>> 0, a2 = ipStringToInt(info.getIPv4()) >>> 0;
            var common = (m1 & m2) >>> 0;     // le masque le moins précis décide du chevauchement
            if (((a1 & common) >>> 0) === ((a2 & common) >>> 0))
            {
                return k;
            }
        }
        return -1;
    };

    // Firewall, carte WAN : bail DHCP fictif (adresse publique, masque, passerelle) fourni par la zone Internet
    this.leaseWAN = function()
    {
        var info = connectable.getIPInfo(ROUTER_WAN);
        if ((info.getIPv4() !== null) && !info.getStatic()) { return; }
        var cfg = _self.fictivePublicConfig();
        info.setIPv4(cfg.ip);
        info.setNetmask(cfg.mask);
        info.setStatic(false);
        connectable.getGatewayManager().setDefaultGateway(cfg.gateway);
    };

    this.releaseWAN = function()
    {
        var info = connectable.getIPInfo(ROUTER_WAN);
        if ((info.getIPv4() !== null) && !info.getStatic())
        {
            info.setIPv4(null);
            info.setNetmask(null);
            connectable.getGatewayManager().setDefaultGateway(null);
        }
    };

    // Adresse publique fictive propre à ce routeur (stable, jamais utilisée par un autre routeur)
    this.fictivePublicConfig = function()
    {
        var firsts = [82, 88, 91, 109, 176, 185, 193, 212];
        var n = _self.id;
        for (var tries = 0; tries < 50; tries++, n++)
        {
            var a = firsts[n % firsts.length], b = 1 + ((n * 37) % 250), c = 1 + ((n * 91) % 250);
            var ip = a + "." + b + "." + c + ".2";
            if ((network.isIPInUse(ip, _self) === false) && ((type !== "firewall") || (_self.networkConflict(ROUTER_WAN, ip, "255.255.255.0") < 0)))
            {
                return {ip: ip, mask: "255.255.255.0", gateway: a + "." + b + "." + c + ".1"};
            }
        }
        return {ip: "82.1.1.2", mask: "255.255.255.0", gateway: "82.1.1.1"};
    };

    this.flashStatus = function(ok, ip)
    {
        inetStatus = {ok: (ok === true), ip: ip || "", t: Date.now()};
    };

    this.drawStatus = function(ctx)
    {
        if (inetStatus === null)
        {
            return;
        }
        var age = Date.now() - inetStatus.t;
        if (age >= INET_STATUS_MS)
        {
            inetStatus = null;
            return;
        }
        var r = drawable.getRect();
        var cx = r.x + r.width / 2;
        var cy = r.y + r.height / 2;
        var col = inetStatus.ok ? "31,168,79" : "217,48,37";
        var fade = (age < INET_STATUS_MS - 600) ? 1 : (INET_STATUS_MS - age) / 600;
        ctx.save();
        // Ondes qui partent du nuage
        for (var i = 0; i < 3; i++)
        {
            var p = (age - i * 260) / 1100;
            if ((p > 0) && (p < 1))
            {
                ctx.beginPath();
                ctx.arc(cx, cy, r.width * 0.4 + p * 46, 0, Math.PI * 2);
                ctx.lineWidth = 4 * (1 - p) + 1;
                ctx.strokeStyle = "rgba(" + col + "," + (0.85 * (1 - p)) + ")";
                ctx.stroke();
            }
        }
        // Halo
        var g = ctx.createRadialGradient(cx, cy, r.width * 0.2, cx, cy, r.width * 0.75);
        g.addColorStop(0, "rgba(" + col + "," + (0.35 * fade) + ")");
        g.addColorStop(1, "rgba(" + col + ",0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r.width * 0.75, 0, Math.PI * 2);
        ctx.fill();
        // Pastille au-dessus du nuage : coche ou croix + adresse
        var label = (inetStatus.ok ? "\u2713 " : "\u2717 ") + (inetStatus.ok ? _("Ping OK") : _("Ping failed")) + (inetStatus.ip ? " \u00b7 " + inetStatus.ip : "");
        ctx.font = "bold 13px sans-serif";
        var w = ctx.measureText(label).width + 20;
        var rise = Math.min(age, 300) / 300;
        var by = r.y - 12 - 8 * rise;
        ctx.globalAlpha = fade * rise;
        ctx.fillStyle = "rgb(" + col + ")";
        var bx = cx - w / 2;
        ctx.beginPath();
        var rad = 11;
        ctx.moveTo(bx + rad, by - 11);
        ctx.arcTo(bx + w, by - 11, bx + w, by + 11, rad);
        ctx.arcTo(bx + w, by + 11, bx, by + 11, rad);
        ctx.arcTo(bx, by + 11, bx, by - 11, rad);
        ctx.arcTo(bx, by - 11, bx + w, by - 11, rad);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, cx, by + 1);
        ctx.restore();
    };

    this.getDrawable = function() 
    {
        return drawable;
    };
    
    this.getType = function() 
    {
        return type;
    };
    
    this.getVerboseStr = function(connectable,i)
    {
        var result = "";
        
        result += "Network Mask: " + ((connectable.getIPInfo(i).getNetmask() === null)?"-":connectable.getIPInfo(i).getNetmask());
        result += "\n";
        result += "DNS 1: " + ((connectable.getIPInfo(i).getDNS1() === null)?"-":connectable.getIPInfo(i).getDNS1());
        result += "\n";
        result += "DNS 2: " + ((connectable.getIPInfo(i).getDNS2() === null)?"-":connectable.getIPInfo(i).getDNS2());
        if (connectable.getGatewayManager() !== null)
        {
            result += "\n";
            result += connectable.getGatewayManager().getGatewayDescription();
        }
        if (apps !== null)
        {
            var names = this.getAppNames();
            for (var n=0;n<names.length;n++)
            {
                var app = this.getApp(names[n]);
                result += app.getAppDescription();
            }
        }

        return result;
    };
    
    this.getStrInfo = function() 
    {
        var result = name;
        
        if (type === "accesspoint")
        {
            var channelinfo = _("Channel") + " " + wifi.channel + " \u00b7 " + (wifi.band === "5" ? "5" : "2,4") + " GHz";
            result += "\n" + (wifi.enabled ? "SSID : " + wifi.ssid : _("Wi-Fi off"));
            result += "\n" + channelinfo + " \u00b7 " + (wifi.security === "open" ? _("Open") : wifi.security.toUpperCase());
            result += "\n" + _("Stations:") + " " + this.getStations().length + "/" + (connectable.getConnectorNumber() - 1);
            result += "\nLAN : " + ((connectable.getIPInfo(0).getIPv4() === null) ? "-" : connectable.getIPInfo(0).getIPv4());
            if (wifi.enabled && (network !== null) && (network.getChannelConflicts(this).length > 0))
            {
                result += "\n\u26a0 " + _("Channel interference");
            }
            return result;
        }
        
        if (type === "internet")
        {
            var routers = 0;
            for (var q = 0; q < connectable.getConnectorNumber(); q++)
            {
                if (connectable.getConnector(q).isConnected()) { routers++; }
            }
            result += "\n" + sites.length + " " + _("sites") + " \u00b7 " + routers + " " + _("routers");
            return result;
        }

        if (type === "switch")
        {
            var up = 0;
            for (var p = 0; p < connectable.getConnectorNumber(); p++)
            {
                if (connectable.getConnector(p).isConnected() && !connectable.getConnector(p).isDisabled())
                {
                    up++;
                }
            }
            result += "\n" + connectable.getConnectorNumber() + " " + _("ports") + " \u00b7 " + up + " " + _("active");
            return result;
        }

        if (connectable.getIpMode() === IPMODE_UNIQUE)
        {
            for (var i = 0; i < connectable.getConnectorNumber();i++)
            {
                if (isRoutingType(type) && (i !== ROUTER_WAN) && (connectable.getIPInfo(i).getIPv4() === null)) { continue; }   // carte LAN désactivée : masquée
                result += "\n";
                result += this.getConnectorDesc(i);
                result += ": ";
                result += (connectable.getIPInfo(i).getIPv4() === null)?"-":connectable.getIPInfo(i).getIPv4();
                if (NetworkSimulator.verbose == true)
                {
                    result += "\n";
                    result += this.getVerboseStr(connectable,i);
                }
            }
        }
        if ((type === "computer") || (type === "laptop") || (type === "printer"))
        {
            var ap = this.getWirelessAP();
            if (ap !== null)
            {
                result += "\n" + "Wi-Fi : " + ap.getWifi().ssid;
            }
            var printer = this.getApp("PrinterService");
            if (printer !== null)
            {
                result += "\n" + printer.getStatusLine();
            }
        }
        else if (connectable.getIpMode() === IPMODE_SHARED)
        {
            result += "\n";
            result += _("IP: ");
            result += (connectable.getIPInfo(0).getIPv4() === null)?"-":connectable.getIPInfo(0).getIPv4();
            if (NetworkSimulator.verbose == true)
            {
                result += "\n";
                result += this.getVerboseStr(connectable,0);
            }
        }
        
        return result;
    };
    
    // Appelé à chaque pas de simulation : les applications qui ont une activité propre
    // (ex. l'imprimante qui fait avancer ses travaux) la font progresser ici.
    this.update = function()
    {
        for (var id in apps)
        {
            if (typeof apps[id].app.update === "function")
            {
                apps[id].app.update();
            }
        }
    };

    this.getMenu = function() 
    {
        return menu;
    };
    
    this.dispose = function() 
    {
        if (menu.getVisible()) 
        {
            menu.hide();
        }
        uimanager.deleteMenu(menu);
        drawable.dispose();
    };

    init();
};

// Applications que l'on peut recréer à partir d'un fichier sauvegardé (liste blanche).
// Résolue à l'appel (et non au chargement du script) pour ne pas dépendre de l'ordre
// de concaténation des fichiers dans le bundle.
Host.getApplicationConstructor = function(name)
{
    switch (name)
    {
        case "DHCPClient": return DHCPClient;
        case "DHCPServer": return DHCPServer;
        case "FirewallDHCP": return FirewallDHCP;
        case "DNSClient": return DNSClient;
        case "DNSServer": return DNSServer;
        case "HTTPClient": return HTTPClient;
        case "HTTPServer": return HTTPServer;
        case "PrinterService": return PrinterService;
        case "PrinterWeb": return PrinterWeb;
        case "PrintClient": return PrintClient;
    }
    return null;
};
