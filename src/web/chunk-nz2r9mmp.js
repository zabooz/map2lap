import{Ci as n}from"./chunk-e9hxhm6t.js";import{ak as u}from"./chunk-gvnjfg92.js";import{Pm as s}from"./chunk-9x2563ga.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as p,m as q};
