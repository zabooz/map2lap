function a(r){let e=[],t=[],n=0;return async(o,s=!1)=>{if(n>=r)await new Promise((i)=>(s?t:e).push(i));else n++;try{return await o()}finally{let i=t.shift()??e.shift();if(i)i();else n--}}}
export{a as aa};
