
/* Float64 sparse evaluation of the affine/attention/gated layers used in submission 00002. */
"use strict";
function buildTransformer(pack) {
  const {spec, tensors} = pack;
  if (spec.positions !== "absolute" || spec.workspace !== 0 || spec.uncertainty !== "variance") {
    throw Error("Unsupported embedding or readout");
  }
  const W = {};
  for (const [name, item] of Object.entries(tensors)) {
    const [shape, flatIndices, numbers] = item;
    const columns = shape.length === 1 ? 1 : shape[1];
    W[name] = {shape, src: Int32Array.from(flatIndices, k => Math.floor(k / columns)),
      dst: Int32Array.from(flatIndices, k => k % columns), values: Float64Array.from(numbers)};
  }
  function vector(name) {
    const m = W[name], out = new Float64Array(m.shape[0]);
    for (const index of (pack.negativeZeros[name] || [])) out[index] = -0;
    for (let i=0;i<m.values.length;i++) out[m.src[i]] = m.values[i];
    return out;
  }
  function affine(name) {
    const m=W[name+".W"], bias=vector(name+".b");
    return x => {
      const y=bias.slice();
      for (let i=0;i<m.values.length;i++) y[m.dst[i]] += x[m.src[i]]*m.values[i];
      return y;
    };
  }
  function matrix(name) {
    const m=W[name];
    return x => {
      const y=new Float64Array(m.shape[1]);
      for (let i=0;i<m.values.length;i++) y[m.dst[i]] += x[m.src[i]]*m.values[i];
      return y;
    };
  }
  function addTo(target,update) {
    for(let j=0;j<target.length;j++) target[j]+=update[j];
  }
  function layer(l,p) {
    if(l.norm!=="none" || !["identity","sigmoid","relu"].includes(l.activation)) throw Error("Unsupported layer");
    const heads=l.heads.map(([dk,dv],i)=>{
      const h=p+"h"+i+".";
      return {dk,dv,q:affine(h+"q"),k:affine(h+"k"),v:affine(h+"v"),out:matrix(h+"o.W")};
    });
    const attBias=heads.length ? vector(p+"att.b") : null;
    const input=l.ff ? affine(p+"in") : null, gate=l.gated ? affine(p+"gate") : null;
    const output=l.ff ? affine(p+"out") : null;
    return states => {
      if(heads.length) {
        const updates=states.map(()=>attBias.slice());
        for(const head of heads) {
          const keys=states.map(head.k), values=states.map(head.v);
          states.forEach((row,j)=>{
            const q=head.q(row), scores=new Float64Array(states.length);
            let largest=-Infinity, total=0;
            for(let a=0;a<states.length;a++) {
              let dot=0;
              for(let b=0;b<head.dk;b++) dot+=q[b]*keys[a][b];
              scores[a]=dot/Math.sqrt(head.dk);
              largest=Math.max(largest,scores[a]);
            }
            for(let a=0;a<scores.length;a++) {scores[a]=Math.exp(scores[a]-largest);total+=scores[a];}
            const attended=new Float64Array(head.dv);
            for(let a=0;a<scores.length;a++) {
              const prob=scores[a]/total;
              if(prob!==0) for(let b=0;b<head.dv;b++) attended[b]+=prob*values[a][b];
            }
            addTo(updates[j],head.out(attended));
          });
        }
        states.forEach((row,j)=>addTo(row,updates[j]));
      }
      if(l.ff) for(const row of states) {
        const v=input(row), g=gate ? gate(row) : null;
        for(let j=0;j<v.length;j++){
          if(l.activation==="sigmoid") {
            const z=v[j], e=Math.exp(-Math.abs(z));
            v[j]=z>=0 ? 1/(1+e) : e/(1+e);
          }
          if(l.activation==="relu") v[j]=Math.max(0,v[j]);
          if(g) v[j]*=g[j];
        }
        addTo(row,output(v));
      }
    };
  }
  const embed=affine("input"), read=affine("out");
  const pos=W.position, positions=Array.from({length:pos.shape[0]},()=>new Float64Array(pos.shape[1]));
  for(let i=0;i<pos.values.length;i++) positions[pos.src[i]][pos.dst[i]]=pos.values[i];
  const stages=spec.stages.map((s,i)=>({r:s.repeat,layers:s.layers.map((l,j)=>layer(l,"s"+i+".l"+j+"."))}));
  return (context, query) => {
    const n=context.length;
    if(n+1>positions.length || !Number.isFinite(query) || query<0 || query>1 ||
        !context.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=1)) throw Error("Invalid input");
    const states=context.map(([x,y])=>embed([x,y,1,0,0]));
    states.push(embed([query,0,0,1,0]));
    states.forEach((row,i)=>addTo(row,positions[i]));
    for(const {r:[a,b,c,d],layers} of stages){
      const reps=a+b*n+c*n*n+d*(n===0 ? 0 : Math.floor(Math.log2(n))+1);
      for(let k=0;k<reps;k++) for(const advance of layers) advance(states);
    }
    return Array.from(read(states[n]));
  };
}
if(typeof module!=="undefined") module.exports={buildTransformer};

/* Optional, independent analytical reference overlay. The transformer never calls it. */
"use strict";
function analyticalReference(context) {
  const n=context.length, k=(x,z)=>Math.exp(-0.5*((x-z)/0.1)**2);
  const L=Array.from({length:n},()=>new Float64Array(n));
  const solve=rhs=>{
    const v=new Float64Array(n);
    for(let i=0;i<n;i++){
      let a=rhs[i];
      for(let j=0;j<i;j++) a-=L[i][j]*v[j];
      v[i]=a/L[i][i];
    }
    return v;
  };
  for(let i=0;i<n;i++) for(let j=0;j<=i;j++){
    let a=k(context[i][0],context[j][0])+(i===j ? 0.01 : 0);
    for(let l=0;l<j;l++) a-=L[i][l]*L[j][l];
    L[i][j]=i===j ? Math.sqrt(a) : a/L[j][j];
  }
  const y=solve(context.map(row=>row[1]));
  return q=>{
    const v=solve(context.map(row=>k(row[0],q)));
    let m=0,s=1;
    for(let i=0;i<n;i++){m+=v[i]*y[i];s-=v[i]*v[i];}
    return [m,s];
  };
}
if(typeof module!=="undefined") module.exports={analyticalReference};

let forward;
self.onmessage=event=>{
  const {pack,ctx,grid,id}=event.data;
  if(pack){forward=buildTransformer(pack);return;}
  try{
    const pred=grid.map(q=>forward(ctx,q));
    if(!pred.every(([m,v])=>Number.isFinite(m)&&Number.isFinite(v)&&v>0)) throw Error("The network returned an invalid prediction.");
    const exact=analyticalReference(ctx);
    postMessage({id,grid,pred,gp:grid.map(exact),ctx});
  }catch(error){postMessage({id,error:String(error.message)});}
};
