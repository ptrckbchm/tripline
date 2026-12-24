"use strict";
// Pure, offline safety model. No network, storage or Microsoft credentials.
function decision({base,local,remote,knownEtag,currentEtag}) {
 if(!base||!knownEtag) return {ok:false,reason:"NO_BASE"};
 if(currentEtag!==knownEtag) return {ok:false,reason:"STALE_ETAG"};
 if(remote!==base) return {ok:false,reason:"REMOTE_CHANGED"};
 if(local===base) return {ok:false,reason:"NO_CHANGE"};
 return {ok:true,reason:"ELIGIBLE_PREFLIGHT_ONLY"};
}
function result(status,verified){
 if(status===412)return "PRECONDITION_FAILED";
 if(status===409)return "CONFLICT";
 if(status===null)return "UNKNOWN_NO_RETRY";
 if(status>=200&&status<300)return verified===true?"VERIFIED":"UNVERIFIED_NO_RETRY";
 return "ERROR_NO_RETRY";
}
function run(){const cases=[
 ["Nur lokal geändert, unveränderte Cloud",()=>decision({base:"A",local:"B",remote:"A",knownEtag:"E1",currentEtag:"E1"}).ok],
 ["Beide Geräte geändert: gesperrt",()=>decision({base:"A",local:"B",remote:"C",knownEtag:"E1",currentEtag:"E1"}).reason==="REMOTE_CHANGED"],
 ["Veraltete ETag: gesperrt",()=>decision({base:"A",local:"B",remote:"A",knownEtag:"E1",currentEtag:"E2"}).reason==="STALE_ETAG"],
 ["Fehlende Basis: gesperrt",()=>decision({base:null,local:"B",remote:"A",knownEtag:"E1",currentEtag:"E1"}).reason==="NO_BASE"],
 ["Unveränderte lokale Daten: kein Upload",()=>decision({base:"A",local:"A",remote:"A",knownEtag:"E1",currentEtag:"E1"}).reason==="NO_CHANGE"],
 ["HTTP 412: nicht erneut hochladen",()=>result(412,false)==="PRECONDITION_FAILED"],
 ["HTTP 409: Konflikt",()=>result(409,false)==="CONFLICT"],
 ["Netzwerkantwort verloren: unklar, kein Retry",()=>result(null,false)==="UNKNOWN_NO_RETRY"],
 ["HTTP 200 ohne Nachprüfung: nicht als verifiziert werten",()=>result(200,false)==="UNVERIFIED_NO_RETRY"],
 ["HTTP 200 mit Nachprüfung: verifiziert",()=>result(200,true)==="VERIFIED"]];
 const host=document.getElementById("results"),ul=document.createElement("ul");host.replaceChildren();let n=0;for(const [name,test] of cases){const ok=test();if(ok)n++;const li=document.createElement("li");li.className=ok?"pass":"fail";li.textContent=(ok?"✓ ":"✗ ")+name;ul.append(li)}const summary=document.createElement("p");summary.textContent=`${n}/${cases.length} Offline-Logiktests bestanden. Kein Nachweis für serverseitige Atomizität.`;host.append(summary,ul)}document.getElementById("run").addEventListener("click",run);
