import{zi as n}from"./chunk-f0zqj3aj.js";import{Zj as u}from"./chunk-ae64fk0j.js";import{Mm as s}from"./chunk-8nbvv72b.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as p,m as q};
