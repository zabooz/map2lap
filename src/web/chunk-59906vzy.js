import{D as n}from"./chunk-4a01kvgb.js";import{Ia as u}from"./chunk-ce7gest9.js";import{id as s}from"./chunk-rq9kq6ft.js";var i=s(u(),1);function f(r,o,t,e="error"){n.post({id:r,title:o,message:t,tone:e,onDismiss:()=>n.remove(r)})}function m(r,o,t){i.useEffect(()=>{if(t)f(r,o,t);return()=>n.remove(r)},[r,o,t])}
export{f as a,m as b};
