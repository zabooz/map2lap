import{C as n}from"./chunk-hv3e3fyh.js";import{Ma as u}from"./chunk-nxbyyba0.js";import{md as s}from"./chunk-fzhck1s0.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as a,m as b};
