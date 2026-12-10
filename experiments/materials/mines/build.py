# Analytic sparse projection assembler. A wire list is a register-linear form.
def build():
 D=1440; K=24; B=K; H=7; W=64; A={}; reg={}; state=[-1,-1,'',0,0,False,0]
 def ix(n):
  if n not in reg: reg[n]=len(reg)
  assert reg[n]<D,n
  return reg[n]
 def v(n,k=1.): return [(n,k)]
 def c(k): return v('',k)
 def sc(e,k): return [(n,x*k) for n,x in e]
 def neg(e): return sc(e,-1.)
 def vs(names,k=1.): return [(n,k) for n in names]
 def ns(s,n): return [s+str(j) for j in range(n)]
 def ve(names): return [v(n) for n in names]
 def arr(n,shape): A[n]=np.zeros(shape)
 def aff(p,j,e):
  for n,x in e:
   if n=='': A[p+'.b'][j]+=x
   else: A[p+'.W'][ix(n),j]+=x
 def dest(p,j,e):
  for n,x in e: A[p+'.W'][j,ix(n)]+=x
 def stage(): state[0]+=1; state[1]=-1
 def layer(f,act='relu',g=False):
  state[1]+=1; p='s'+str(state[0])+'.l'+str(state[1])+'.'; state[2:]=[p,0,f,g,0]
  if f:
   arr(p+'in.W',(D,f)); arr(p+'in.b',(f,)); arr(p+'out.W',(f,D)); arr(p+'out.b',(D,))
   if g: arr(p+'gate.W',(D,f)); arr(p+'gate.b',(f,))
 def mul(f): layer(f,'identity',True)
 def rel(f): layer(f,'relu',True)
 def unit(e,o,g=None):
  p,j,f,gated=state[2:6]; assert j<f,(p,j); aff(p+'in',j,e); dest(p+'out',j,o)
  if gated: aff(p+'gate',j,c(1.) if g==None else g)
  state[3]+=1
 def clip(e,o,g=None): unit(e,o,g); unit(e+c(-1),neg(o),g)
 def ge(e,j,o,g=None): clip(sc(e+c(.75-j),2),o,g)
 def eq(e,j,o,g=None): ge(e,j,o,g); ge(e,j+1,neg(o),g)
 def head(q,k,val,out):
  p=state[2]; h=p+'h'+str(state[6])+'.'; state[6]+=1
  if state[6]==1: arr(p+'att.b',(D,))
  dk=len(q); dv=len(val)
  for pre,n,cols in [('q',dk,[sc(e,math.sqrt(dk)) for e in q]),('k',dk,k),('v',dv,val)]:
   arr(h+pre+'.W',(D,n)); arr(h+pre+'.b',(n,))
   for j,e in enumerate(cols): aff(h+pre,j,e)
  arr(h+'o.W',(dv,D))
  for j,e in enumerate(out): dest(h+'o',j,e)
 def spatial(rad,L=1024.):
  q=[]; k=[]
  for d in ['r','c']:
   for j in range(30): q.append(vs([d+str(i) for i in range(max(0,j-rad),min(30,j+rad+1))],L)); k.append(v(d+str(j)))
  return q,k
 def near(val,out):
  q,k=spatial(1); head(q,k,val,out)
 def world(val,out): head([c(1024)],[v('cell')],val,out)
 def mean(val,out): head([c(0)],[c(0)],val,out)
 def adr(e,val,out): head([sc(e,2048),c(-1024)],[v('id'),v('id2')],val,out)
 def choose(n,val,out): head([c(1024)],[v(n,2)+v('board')],val,out)
 def clear(names):
  for n in names: unit(v(n),v(n,-1))
 def spline(e,xs,ys,o,g=None):
  if ys[0]: unit(c(1),sc(o,ys[0]),g)
  old=0.
  for j,x in enumerate(xs):
   s=(ys[j+1]-ys[j])/(xs[j+1]-x) if j+1<len(xs) else 0.
   if s!=old: unit(e+c(-x),sc(o,s-old),g)
   old=s
 inp=['board','cell','factor','work','row','col','vis','clue','rows','cols','M','ar','ac','br','bc','w0','w1','w2','w3']; arr('input.W',(19,D)); arr('input.b',(D,)); arr('out.W',(D,2)); arr('out.b',(2,)); arr('position',(489+W,D)); arr('workspace',(W,D))
 for i,n in enumerate(inp): A['input.W'][i,ix(n)]=1
 A['input.W'][1,ix('u')]=1; A['input.W'][6,ix('u')]=-1; A['workspace'][-1,ix('null')]=1
 # Coordinate charts of finite subsets of integer axes. No board/clue inputs.
 def combsum(f,m): return sum(math.comb(f,i) for i in range(min(f,m)+1))
 def coord(t,m):
  if not t: return (0,0)
  if m==1: return ((1<<(t-1)) if t<=B else 0,t)
  j=0
  while combsum(j+1,m)<=t: j+=1
  low,l=coord(t-combsum(j,m),m-1); return (low+(1<<j),j+1)
 modes=ns('mode',4); chart=[ns('grid'+str(m)+'_',B+1) for m in range(4)]
 for t in range(489+W):
  pp=A['position'][t]; pp[ix('id')]=t; pp[ix('id2')]=t*t
  for i in range(4):
   x,l=coord(t,i+1) if i<3 else (t,sum(1 for j in range(10) if t>=2**j)); pp[ix(chart[i][-1])]=l
   for j in range(B): pp[ix(chart[i][j])]=(x>>j)&1
 colors=ns('color',25); uc=ns('uc',25); local=ns('local',25); Bm=ns('Bm',25); Bs=ns('Bs',25); sig=ns('sig',25); back=ns('back',25)
 stage(); rel(84)
 for d,x,y in [('r','row','rows'),('c','col','cols')]:
  for j in range(-1,31): unit(v(x)+c(-j),[(d+str(j+h),z) for h,z in [(-1,1),(0,-2),(1,1)] if 0<=j+h<30],v('cell'))
  ext=v(d+'ext'); unit(v('cell'),ext); clip(v(x),ext,v('cell')); clip(v(y)+v(x,-1)+c(-1),ext,v('cell'))
 unit(v('rows'),v('N'),v('cols'))
 for a in ['a','b']: unit(v(a+'r'),v(a+'id'),v('cols')); unit(v(a+'c')+v('factor'),v(a+'id'))
 rel(56); unit(v('rext'),v('deg'),v('cext'))
 for i in range(25):
  a=vs(['r'+str(j) for j in range(i//5,30,5)]); b=vs(['c'+str(j) for j in range(i%5,30,5)]); unit(a,v(colors[i]),b); unit(a+v('u')+c(-1),v(uc[i]),b)
 for n in ['aid','bid']: unit(v(n),v(n+'2'),v(n))
 stage(); mul(40); near(ve(uc+['m']),ve(local+['am'])); world(ve(['u','m']),ve(['GU','GM']))
 for n in local: unit(v(n),v(n),v('deg')+c(-1))
 unit(vs(local),v('na'),v('deg')); unit(v('am'),v('res',-1),v('deg')); unit(v('clue'),v('res'))
 for n in ['GU','GM']: unit(v(n),v(n),v('N')+c(-1))
 rel(64)
 for s,bs in [(False,Bm),(True,Bs)]:
  q,k=spatial(2,4096.); rhs=(v('na')+v('res',-1)) if s else v('res'); head(q+ve(local)+[c(1)],k+[v(n,64) for n in local]+[v('board',8192)+vs(['vis','board'],16384)+c(-16384)+sc(rhs,-64)],ve(local),ve(bs))
 for a,b,h,s in zip(local,Bm,Bs,sig): unit(v(a)+v(b,-1)+c(-1/64),v(s),v('vis')); unit(v(a)+v(h,-1)+c(-1/64),v(s,-1),v('vis'))
 clip(c(.5)+v('M')+vs(['GM','GU'],-1),v('gf',2)); clip(c(.5)+v('GM')+v('M',-1),v('gf',-2)); mul(192); near(ve(sig),ve(back))
 for b,k in zip(back,colors): unit(v(b),v('ev'),v(k))
 unit(v('gf'),v('ev')); clear(local+Bm+Bs+sig+back+['na','res','am','GU','GM','gf']); rel(112)
 for s in [1,-1]:
  e=v('ev',s*1024); clip(e,(v('m') if s==1 else [])+v('u',-1),v('u'))
  for n in uc: clip(e,v(n,-1),v(n))
 unit(v('ev'),v('ev',-1)); unit(v('ev',-1),v('ev'))
 stage(); mul(12); near(ve(['u','m','vis']),ve(['ua','ma','va'])); world(ve(['u','m']),ve(['GU','GM'])); unit(v('ua'),v('nA'),v('deg')); unit(v('ma'),v('rA',-1),v('deg')); unit(v('clue'),v('rA')); unit(v('va'),v('nV'),v('deg')); unit(v('GU'),v('U'),v('N')); unit(v('GM'),v('rem',-1),v('N')); unit(v('M'),v('rem')); rel(520)
 for n,lim,fn,dst,g in [('nA',9,lambda j:1/max(j,1),'iA',v('vis')),('nV',9,lambda j:1/(1+j),'iV',v('u')),('U',480,lambda j:1/max(j,1),'iU',None)]:
  xs=list(range(lim+1)); spline(v(n),xs,[fn(j) for j in xs],v(dst),g)
 diff=v('rem',2)+v('U',-1); unit(v('rem'),v('minor')); unit(diff,v('minor',-1)); ge(diff,1,v('flip')); mul(8)
 for a,b,t in [('rem','iU','dens'),('rA','iA','targ'),('deg','iA','wA'),('deg','iV','wV'),('N','iU','wG')]: unit(v(a),v(t),v(b))
 mul(1); unit(v('dens'),v('p'),v('u')); stage(); mul(8); near([v('p')],[v('x')]); world([v('p')],[v('y')]); unit(v('targ'),v('dl')); unit(v('x'),v('dl',-1),v('wA')); unit(v('dens'),v('dg')); unit(v('y'),v('dg',-1),v('wG')); clear(['x','y']); mul(6); near([v('dl')],[v('x')]); unit(v('x'),v('p'),v('wV')); unit(v('dg'),v('p'),v('iV')); clear(['x','dl','dg']); layer(2); unit(v('p',-1),v('p')); unit(v('p')+c(-1),v('p',-1))
 # Group cells by clue signature unless protected; solve for integer class counts.
 stage(); rel(42)
 for a in ['a','b']: head([v('id',2048),v('id2',-1024),c(1024)],[v(a+'id'),v('factor'),v(a+'id2',-1)+v('board',-.5)+vs(['board','factor'],2e6)+c(-2e6)],[v('factor')],[v('attached')])
 ge(c(H)+v('U',-1),0,v('small')); ge(v('attached'),1,v('protect')); ge(v('nV'),1,v('fr')); unit(v('vis'),v('degV'),v('deg')); unit(v('vis'),v('rkey'),v('rA')); unit(v('board'),v('rkey'),v('rem')); unit(v('vis'),v('skey'),v('nA')+v('rA',-1)); unit(v('board'),v('skey'),v('U')+v('rem',-1))
 for a,n in zip(colors,local): unit(v(a)+v('vis')+c(-1),v(n),v('id'))
 rel(34); near(ve(local),ve(Bm)); unit(v('id'),v('tag')); clip(c(1)+vs(['small','protect'],-1),v('tag',-1),v('id')); clip(c(1)+vs(['small','protect','fr'],-1),v('bulk'),v('u'))
 for n in Bm: unit(v(n),v(n),v('deg')+c(-1))
 mul(28)
 for n in Bm+['tag']: unit(v(n),v('norm'),v(n))
 rel(12); head([v(n,131072) for n in Bm+['tag']]+[c(1)],ve(Bm+['tag'])+[v('norm',-65536)+v('id',-64)+v('u',1e13)], [v('id')],[v('gid')]); eq(v('gid')+v('id',-1),0,v('rep'),v('u')); unit(v('gid'),v('gid2'),v('gid'))
 for n,out in [('rkey','minR'),('skey','minS')]:
  q,k=spatial(1,65536); head(q+[c(1)],k+[v('board',131072)+vs(['board','vis'],262144)+v(n,-64)],[v(n)],[v(out)])
 unit(c(1),v(modes[0]))
 for i in range(3): ge(v('minor'),i+2,v(modes[i],-1)+v(modes[i+1]))
 rel(8); head([v('gid',2048),c(1)],[v('gid'),v('gid2',-1024)+v('u',1e7)],[v('rep')],[v('ig')]); unit(v('rep'),v('bulkrep'),v('bulk')); clip(c(3)+v('ig',-4)+v('bulk',-4),v('multi'),v('rep'))
 mul(8); sing=v('rep')+vs(['multi','bulkrep'],-1); mean([v('multi'),sing],ve(['prem','pres'])); world([v('multi'),v('multi')+sing],ve(['tm','ng'])); unit(v('id')+c(1),v('pm'),v('prem')); unit(v('id')+c(1),v('ps'),v('pres')); unit(v('N'),v('nm'),v('tm')); unit(v('N')+c(-1),v('ng'),v('ng')); mul(3); unit(v('multi'),v('rank'),v('pm')); unit(sing,v('rank'),v('ps')+v('nm'))
 col=ns('col#',K); mem=ns('member',K); size=ns('size',K); row=ns('eq',K)+['rhs']; z=ns('z',K+1); pv=ns('pv',K+1); rel(4*K)
 for j,n in enumerate(col): eq(v('rank'),j,v(n),v('rep'))
 mul(K+4); adr(v('gid'),ve(col),ve(mem))
 for n in mem: unit(v(n),v(n),v('u')+c(-1))
 mul(2*K+8); world(ve(mem),ve(size)); near(ve(col),ve(row[:K]))
 for n in size: unit(v(n),v(n),v('N')+c(-1))
 for n in row[:K]: unit(v(n),v(n),v('degV')+c(-1))
 unit(v('vis'),v('rhs'),v('rA')); unit(v('board'),v('rhs'),v('rem')); rel(3*K+2)
 for a,n,t in zip(col,size,row): ge(v(n),1,v(t),v('board')); unit(v(n),v('g'),v(a))
 layer(5); unit(v('minR'),v('hi')); unit(v('minR')+v('g',-1),v('hi',-1)); unit(v('g')+v('minS',-1),v('lo'))
 stage(); rel(8)
 for j in [-1,1]: eq(v(row[0]),j,v('ok')+v('sign',j),vs(['board','vis']))
 mul(K+1)
 for a,b in zip(row,z): unit(v(a),v(b),v('sign'))
 mul(8*K+20); head([c(1)],[v('ok',65536)+v('id',-64)],ve(z+['ok']),ve(pv+['pok']))
 for j,a in enumerate(row):
  dst=row[(j-1)%K] if j<K else a
  if a!=dst: unit(v(a),v(dst)+v(a,-1))
  unit(v(pv[j]),v(dst),v(col[0])+v(row[0],-1))
 for j,a in enumerate(col): unit(v(a),v(col[(j-1)%K])+v(a,-1))
 unit(v(col[0]),v('piv'),v('pok')); clear(z+pv+['pok','sign','ok'])
 # Two broadcast matrices: bit digits -> free counts -> all counts.
 stage(); rel(168); free=v('rep')+v('piv',-1); fc=z; pos=ns('coord',B)+['len']; fs=ns('slot',8); y=Bs[:K]; cnt=pv[:K]; xa=sig; xb=back
 for j in range(9): ge(v('hi')+v('lo',-1),2**j,v('wid'),free)
 unit(v('lo'),v('startValue')); unit(v('hi')+v('lo',-1),v('startValue'),v('flip')); ge(v('ng'),K,v('fail'))
 for i in range(4):
  for a,b in zip(chart[i],pos): unit(v(a),v(b),v(modes[i]))
 for i,n in enumerate(fs): eq(v('id')+v('N',-1),i+1,v(n),v('factor'))
 mul(8); mean([v('wid')],[v('cw')]); world([v('wid')],[v('aw')]); unit(v('cw'),v('end'),v('id')+c(1)); unit(v('aw'),v('total'),v('N')); unit(v('startValue'),v(fc[0]),free)
 rel(40); head([c(1024)],[v('null')],[v('len')],[v('lastlen')]); start=v('end')+v('wid',-1); spline(start,list(range(B+1)),[2.**-j for j in range(B+1)],v('stride'),c(1)+v('flip',-2)); ge(v('total'),B+1,v('fail')); ge(v('total')+v('lastlen',-1),0,v('fail')); ge(v('len')+v('total',-1),1,v('bad')); unit(v('null'),v('bad')); rel(4*B)
 for b in range(B): ge(v('end'),b+1,v(fc[b+1],2**b),v('stride')); ge(start,b+1,v(fc[b+1],-2**b),v('stride'))
 pool=ns('cache',K*(B+1)); G=[pool[i*(B+1):(i+1)*(B+1)] for i in range(K)]; mul(604)
 for j in range(K):
  choose(col[j],ve(fc),ve(G[j])); unit(v(G[j][0]),v(y[j]));
  for a,b in zip(pos,G[j][1:]): unit(v(a),v(y[j]),v(b))
 mul(1204); eqtok=vs(['board','vis']); new=[v('rhs')]+[v(a)+v(b,-1) for a,b in zip(col,row)]; delta=[a+v(b,-1) for a,b in zip(new,fc)]
 for j in range(K):
  choose(col[j],delta,ve(G[j])); unit(v(G[j][0]),v(cnt[j]));
  for a,b in zip(y,G[j][1:]): unit(v(a),v(cnt[j]),v(b))
  clear(G[j])
 for s in [-128,128]: head([v(a,-s) for a in y]+[c(1)],ve(row[:K])+[v('rhs',s)+v('work',64)+vs(['board','work','vis'],1e7)+c(-1e7)],[eqtok],[v('bad')])
 mul(32); adr(v('aid'),ve(mem+['m']),ve(xa)); adr(v('bid'),ve(mem+['m']),ve(xb))
 for n in cnt: unit(v(n),v(n,-1),v('null'))
 stage(); layer(2060); xs=[2.**j for j in range(1020,-1021,-4)]
 for j in range(4): spline(v('w'+str(j),-1),[-x for x in xs],[math.log(x) for x in xs],v('lg'+str(j)))
 layer(8,'sigmoid',True)
 for j in range(4):
  for h in [48,680]: unit(v('lg'+str(j),-1)+c(-h),v('rr'+str(h)+'_'+str(j),math.exp(h)),v('w'+str(j)))
 rel(16)
 for j in range(4):
  a=v('rr48_'+str(j)); b=v('rr680_'+str(j)); unit(a,v('ratio'+str(j))); clip(v('lg'+str(j),-1),v('ratio'+str(j)),b+neg(a))
 rel(280)
 for j in range(4):
  e=v('ratio'+str(j)); o=v('lg'+str(j)); oldS=0.; oldQ=0.; xs=[2.**(i/32) for i in range(65)]
  for l,x in enumerate(xs):
   s=0.; q=0.
   if l+1<len(xs):
    dx=xs[l+1]-x; d1=math.log1p(.5*dx/x); d2=math.log1p(dx/x); q=(2*d2-4*d1)/(dx*dx); s=d2/dx-q*dx
   unit(e+c(-x),o,c(s-oldS)+sc(e+c(-x),q-oldQ)); oldQ=q; oldS=s+2*q*(xs[l+1]-x) if l+1<len(xs) else 0.
 stage(); mul(800); fa=ns('fa',8); fb=ns('fb',8); fab=ns('fab',8); dc=[]
 for f in range(8):
  packet=pool[f*53:(f+1)*53]; dc.append(packet[-3:]); choose(fs[f],ve(xa+xb)+[v('lg2')+v('lg0',-1),v('lg1')+v('lg0',-1),v('lg0')+v('lg3')+vs(['lg1','lg2'],-1)],ve(packet))
  for l,n in enumerate(packet[:-3]): unit(v(n),v(fa[f] if l<25 else fb[f]),v(cnt[l%25]) if l%25<K else c(1)); unit(v(n),v(n,-1))
 mul(32)
 for a,b,h,l in zip(fa,fb,fab,dc): unit(v(a),v('logmass'),v(l[0])); unit(v(b),v('logmass'),v(l[1])); unit(v(a),v(h),v(b))
 nb=ns('neighbor',K); mul(56); near(ve(mem),ve(nb))
 for h,l in zip(fab,dc): unit(v(h),v('logmass'),v(l[2])); clear(l)
 for n in nb: unit(v(n),v(n),v('deg')+c(-1))
 rel(1600); keyG=pool[:9*K]; queryG=pool[9*K:18*K]; unit(v('logmass'),v('prior')); unit(v('logmass',-1),v('prior',-1))
 for j in range(K):
  x=v(cnt[j]); g=v(size[j]); ge(neg(x),1,v('bad')); ge(x+neg(g),1,v('bad')); xs=list(range(481 if j==0 else 9)); ys=[-math.lgamma(i+1.) for i in xs]; spline(x,xs,ys,v('logmass')); vals=[ys]+[[(math.log(i-k+1) if i>=k else -128.) for i in xs] for k in range(1,10)]; names=['logmass']+keyG[j*9:j*9+9]; unit(c(1),[(n,y0[0]) for n,y0 in zip(names,vals) if y0[0]])
  for i in xs:
   o=[]
   for n,ys1 in zip(names,vals):
    old=ys1[i]-ys1[i-1] if i else 0.; newS=ys1[i+1]-ys1[i] if i+1<len(xs) else 0.
    if newS!=old: o+=v(n,newS-old)
   unit(g+neg(x)+c(-i),o)
 rel(440); ge(v('bad'),1,v('invalid')); ge(v('fail'),1,v('failbit'))
 for j in range(K):
  for k in range(9): ge(v(nb[j]),k+1,v(queryG[j*9+k]))
 mul(2); unit(v('logmass'),v('key'),c(1)+v('invalid',-1)); unit(v('invalid'),v('key',-1e7)); mul(K+8); av=ns('post',K); head([c(1)],[v('key')],ve(cnt+['invalid']),ve(av+['broken'])); head([c(64)],[v('key')],[v('key')],[v('anchor')])
 for a,b in zip(av,mem): unit(v(a),v('ep'),v(b))
 mul(4); unit(v('ep'),v('postrisk'),v('ig')); unit(v('broken'),v('failbit'),c(1)+v('failbit',-1)); unit(v('key'),v('jk')); unit(v('anchor')+v('key',-1),v('jk'),v('null')); mul(3); unit(v('postrisk')+v('p',-1),v('p'),c(1)+v('failbit',-1)); layer(2); unit(v('p',-1),v('p')); unit(v('p')+c(-1),v('p',-1))
 # Exact hypergeometric productive-neighborhood event by a sentinel normalizer ratio.
 stage(); layer(30); xs=[1.-2.**(-i) for i in range(21)]; spline(v('p'),xs,[-i*math.log(2.) for i in range(21)],v('logsafe')); clip(v('nA')+v('u',-1),v('has')); clip(c(1)+v('p',-1e9)+v('m',-2),v('certain')); mul(6); near([v('logsafe')],[v('logavg')]); head([c(1)],[v('jk')],[v('null')],[v('h0')]); head(ve(queryG)+[c(1)],ve(keyG)+[v('jk')],[v('null')],[v('he')]); unit(v('logavg'),v('log0'),v('deg')); unit(v('logsafe'),v('log0',-1)); unit(v('he'),v('den'),c(1)+v('h0',-1)); unit(v('h0'),v('num'),c(1)+v('he',-1)); rel(282); xs=[-16+i*.25 for i in range(65)]; spline(v('log0'),xs,[math.exp(x) for x in xs],v('I'),v('has')); xs=[2.**(i/16) for i in range(-192,1)]; spline(v('den'),xs,[1/x for x in xs],v('inverse')); mul(6); unit(v('num'),v('j0'),v('inverse')); unit(v('den'),v('dinv'),v('inverse')); unit(c(1)+vs(['p','m'],-1),v('ind'),v('I')); mul(3); unit(v('j0'),v('joint'),c(2)+v('dinv',-1)); mul(4); unit(v('joint'),v('ej'),v('has')); unit(c(1)+vs(['p','m'],-1),v('score'),c(1)+v('dens',-1)); unit(v('certain'),v('score')); mul(2); unit(v('ej'),v('J')); unit(v('ind')+v('ej',-1),v('J'),v('failbit')); mul(2); unit(v('J'),v('score'),v('dens'))
 # Exact subset Bellman backups over the last seven uncertain cells.
 stage(); mul(450); clear(keyG+queryG); hsafe=v('cell')+vs(['vis','u','m'],-1); nSafe=pool[434:434+H]; lin=pool[442:442+H]; obs=pool[450:450+H]; osq=pool[458:458+H]; occ=cnt[1:1+H]
 for j in range(H): unit(v(nb[j+1]),v(nSafe[j]),hsafe)
 unit(v('small'),v('eligible'),c(1)+v('failbit',-1)); mul(100); tr=[(i,j) for i in range(H) for j in range(i,H)]; gram=pool[50:50+len(tr)]; gramAvg=pool[78:78+len(tr)]
 for j in range(H):
  vals=pool[j*H:(j+1)*H]; choose(col[j+1],ve(nb[1:H+1]),ve(vals))
  for l,n in enumerate(vals): unit(v(n),v(obs[j]),v(occ[l]))
  unit(v(occ[j],16),v(obs[j]))
 for (i,j),n in zip(tr,gram): unit(v(nb[i+1]),v(n),v(nSafe[j]))
 mul(60); world(ve(gram),ve(gramAvg))
 for (i,j),n in zip(tr,gramAvg):
  unit(v(n),v(lin[i]),v(occ[j]));
  if i!=j: unit(v(n),v(lin[j]),v(occ[i]))
 for a,b in zip(obs,osq): unit(v(a),v(b),v(a))
 allmask=(1<<H)-1; F=pool[110:110+(1<<H)]; terms=ns('done',H+1); rel(48)
 for j in range(H):
  unit(v(lin[j]),v('gramNorm'),v(occ[j])); unit(v(lin[j],-1),v('gramNorm',-1),v(occ[j])); ge(vs([occ[i] for i in range(H) if i!=j],-1),0,v(F[allmask^(1<<j)]))
 for d in range(2,H+1): ge(v('rem'),d,v(terms[d]))
 stage()
 for d in range(2,H+1):
  masks=[s for s in range(1<<H) if sum((s>>i)&1 for i in range(H))==H-d]; sub=[[i for i in range(H) if (s>>i)&1] for s in masks]; seq=[pool[240+j*d:240+(j+1)*d] for j in range(len(masks))]; used=sum(seq,[]); layer(len(masks)*(d//2))
  for s,S,wires in zip(masks,sub,seq):
   q=[v(a,2**24) for a in lin]+[v(obs[i],65536.) for i in S]+[c(1)]; k=ve(occ)+[v(obs[i]) for i in S]+[v('key')+v('gramNorm',-2**23)+vs([osq[i] for i in S],-32768.)]; head(q,k,[v(F[s|(1<<i)]) for i in range(H) if i not in S],ve(wires))
  while len(seq[0])>1:
   for wires in seq:
    for j in range(0,len(wires)-1,2): unit(v(wires[j+1])+v(wires[j],-1),v(wires[j]))
   seq=[wires[::2] for wires in seq]
   if len(seq[0])>1: layer(len(masks)*(len(seq[0])//2))
  rel((d+2)*len(masks))
  for s,S,wires in zip(masks,sub,seq): ge(vs([occ[i] for i in S],-1),0,v(F[s]),v(wires[0])+v(terms[d]))
  clear(used)
 stage(); mul(H+2); ev=pool[468:468+H+1]; head([c(1)],[v('key')],ve([F[0]]+[F[1<<j] for j in range(H)]),ve(ev)); unit(hsafe,v('dp'),v(ev[0]))
 for j in range(H): unit(v(mem[j+1]),v('dp'),v(ev[j+1]))
 mul(1); unit(v('dp')+v('score',-1),v('score'),v('eligible'))
 # Terminal observation partition for one or two remaining safe cells, including beyond the subset lattice.
 stage(); rel(192); ps=pool[480:504]; ss=pool[504:528]; adj=pool[528:552]; far=pool[552:576]; valid=c(1)+v('invalid',-1)
 head([c(1024)],[v('null')],[v('logmass')+v('prior',-1)],[v('negC')]); world([hsafe],[v('hmean')])
 for j in range(K):
  s=v(size[j])+v(cnt[j],-1); ge(s,1,v(ps[j]),valid); unit(s,v(ss[j]),valid); ge(v(nb[j])+v(mem[j],-1),1,v(adj[j])); ge(v(size[j])+v(nb[j],-1),1,v(far[j]))
 clip(c(1)+v('hmean',-1024),v('nofree'));
 for i in [1,2]: eq(v('U')+v('rem',-1),i,v('last'+str(i)))
 unit(v('prior'),v('vprior'),valid); unit(v('prior',-1),v('vprior',-1),valid); rel(184)
 head([c(1),v('prior')+v('negC')+v('invalid',-1e8)],[v('key')+v('null',1e7),v('null')],[v('null')],[v('oddsArg')]); oldS=0.; oldQ=0.; dx=1./256
 for i in range(129):
  x=i*dx; s=0.; q=0.
  if i<128: q=1/((1-x)*(1-x-dx*.5)*(1-x-dx)); s=1/((1-x)*(1-x-dx))-q*dx
  uarg=v('oddsArg')+c(-x); unit(uarg,v('singleMass'),c(s-oldS)+sc(uarg,q-oldQ)); oldS=s+2*q*dx; oldQ=q
 for allow,own in [(adj,'ownAdj'),(far,'ownFar')]:
  for a,b in zip(allow,mem): unit(v(a),v(own),v(b))
 for i in [1,2]: unit(v('last'+str(i))+v('nofree')+vs(['failbit','eligible'],-1)+c(-1),v('use'+str(i)))
 mul(2); L=2.**36
 for allow,own,ans in [(adj,'ownAdj','mapAdj'),(far,'ownFar','mapFar')]:
  q=[v(n,4*L) for n in mem]+[v(n,L) for n in allow]+[c(1),v(own,L)]; k=ve(ps+ss)+[v('vprior',65536)+v('null',4.5*L),v('null')]; head(q,k,[v('singleMass')],[v(ans)])
 unit(v('use1'),v('score'),c(1)+vs(['m','p','score'],-1)); unit(v('use2'),v('score'),vs(['mapAdj','mapFar'])+v('score',-1)); mul(1); unit(v('m'),v('score',-1),v('score'))
 for n in ['m','p']: A['out.W'][ix(n),0]=1.-2e-10
 A['out.b'][0]=1e-10; A['out.W'][ix('score'),1]=1
 print('registers',len(reg)); print('trace',[(n,ix(n)) for n in ['u','m','U','total','lastlen','failbit','postrisk','joint','eligible','score','dp','last2','use2','mapAdj','mapFar','singleMass']]); return A
