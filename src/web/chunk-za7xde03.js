import{Di as n}from"./chunk-2wfdba0b.js";import{bk as u}from"./chunk-pq7kjrt1.js";import{Qm as s}from"./chunk-04twkafy.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as p,m as q};
