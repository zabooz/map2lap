function n(r,t){let e=t?URL.createObjectURL(new Blob([t],{type:"text/javascript"})):r;try{return new Worker(e,{type:"module"})}finally{if(t)URL.revokeObjectURL(e)}}
export{n as Ja};
