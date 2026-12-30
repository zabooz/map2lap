import{qi as n}from"./chunk-c86y29vm.js";import{Qj as u}from"./chunk-1f0ke3k3.js";import{Dm as s}from"./chunk-bzsdg5e9.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as p,m as q};
