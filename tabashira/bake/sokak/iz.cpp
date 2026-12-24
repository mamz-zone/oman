// Köşe başına ışık izleyici (yol izleme, çok iş parçacıklı). Sokağın pişmiş ışığını üretir.
// Kullanım: iz sahne.bin cikti.bin ornek sekme [esikCos]
// Girdi:  u32 nTri, nNok, nLam, pad; float gunes[3], pad; tri: float[9], float albedo, float isima, u8 tur, u8 gecirgen, u16 pad ; nok: float p[3], n[3]; lam: float p[3], g, tur, r
// Çıktı: nNok * 8 float: gokBati, gokUst, gokDogu, gunesSekme, lamba, pencere, gunesGorur, yakinAO
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cmath>
#include <vector>
#include <algorithm>
#include <thread>
#include <atomic>
#include <cstring>
#include <unordered_map>
using namespace std;
struct V { float x, y, z; V(float a=0,float b=0,float c=0):x(a),y(b),z(c){} V operator+(V o)const{return V(x+o.x,y+o.y,z+o.z);} V operator-(V o)const{return V(x-o.x,y-o.y,z-o.z);} V operator*(float s)const{return V(x*s,y*s,z*s);} };
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);} static inline V nrm(V a){float l=sqrtf(dot(a,a));return l>0?a*(1/l):V(0,1,0);}
struct Tri { V a, e1, e2; float alb, isi; uint8_t tur, gec; };
struct Dug { float lo[3], hi[3]; int32_t sol, say; };  // say>0: yaprak (sol=ilk), değilse iç: sol, sol+1
static vector<Tri> T; static vector<Dug> D; static vector<V> NP, NN; struct Lam { V p; float g, tur, r; }; static vector<Lam> L; static V SUN;
struct Kutu { float lo[3]={1e30f,1e30f,1e30f}, hi[3]={-1e30f,-1e30f,-1e30f}; void kat(const float*p){for(int k=0;k<3;k++){lo[k]=min(lo[k],p[k]);hi[k]=max(hi[k],p[k]);}} void kat(const Kutu&o){for(int k=0;k<3;k++){lo[k]=min(lo[k],o.lo[k]);hi[k]=max(hi[k],o.hi[k]);}} float alan()const{float x=hi[0]-lo[0],y=hi[1]-lo[1],z=hi[2]-lo[2];return x<0?0:x*y+y*z+z*x;} };
static void kur(){ int n=T.size(); vector<Kutu> K(n); vector<int> I(n); vector<float> C(n*3); for(int i=0;i<n;i++){ I[i]=i; V p[3]={T[i].a,T[i].a+T[i].e1,T[i].a+T[i].e2}; for(auto&q:p) K[i].kat(&q.x); for(int k=0;k<3;k++) C[i*3+k]=(K[i].lo[k]+K[i].hi[k])*0.5f; }
  D.reserve(n); D.push_back({}); struct Is{int d,a,b;}; vector<Is> S{{0,0,n}}; while(!S.empty()){ Is s=S.back(); S.pop_back(); Kutu b,c; for(int i=s.a;i<s.b;i++){ b.kat(K[I[i]]); c.kat(&C[I[i]*3]); } for(int k=0;k<3;k++){D[s.d].lo[k]=b.lo[k];D[s.d].hi[k]=b.hi[k];} int m=s.b-s.a; if(m<=4){ D[s.d].sol=s.a; D[s.d].say=m; continue; }
    float en=1e30f; int ek=-1, eb=0; const int B=16; for(int k=0;k<3;k++){ float w=c.hi[k]-c.lo[k]; if(w<1e-6f) continue; Kutu q[B]; int say[B]={0}; for(int i=s.a;i<s.b;i++){ int j=min(B-1,(int)((C[I[i]*3+k]-c.lo[k])/w*B)); q[j].kat(K[I[i]]); say[j]++; } float sa[B]; Kutu z; int t=0; for(int j=B-1;j>0;j--){ z.kat(q[j]); t+=say[j]; sa[j]=t*z.alan(); } z=Kutu(); t=0; for(int j=0;j<B-1;j++){ z.kat(q[j]); t+=say[j]; float m2=t*z.alan()+sa[j+1]; if(t>0&&t<m&&m2<en){en=m2;ek=k;eb=j;} } }
    int o; if(ek<0){ o=(s.a+s.b)/2; } else { float w=c.hi[ek]-c.lo[ek]; auto it=partition(I.begin()+s.a,I.begin()+s.b,[&](int i){return min(B-1,(int)((C[i*3+ek]-c.lo[ek])/w*B))<=eb;}); o=it-I.begin(); if(o==s.a||o==s.b) o=(s.a+s.b)/2; }
    int l=D.size(); D.push_back({}); D.push_back({}); D[s.d].sol=l; D[s.d].say=0; S.push_back({l,s.a,o}); S.push_back({l+1,o,s.b}); }
  vector<Tri> Y(n); for(int i=0;i<n;i++) Y[i]=T[I[i]]; T.swap(Y); }
struct Rng { uint64_t s; Rng(uint64_t a):s(a*0x9E3779B97F4A7C15ull+0x1234567){} uint32_t n(){ s=s*6364136223846793005ull+1442695040888963407ull; uint32_t x=((s>>18)^s)>>27, r=s>>59; return (x>>r)|(x<<((-r)&31)); } float f(){ return (n()>>8)*(1.0f/16777216.0f); } };
// en yakın kesişim; any: herhangi biri yeter. yaprak (gec>0) olasılıkla geçirir
static inline int izle(V o, V d, float tmax, bool any, Rng&R, float&th, bool camGec=true){ V id(1/(fabsf(d.x)<1e-9f?copysignf(1e-9f,d.x):d.x),1/(fabsf(d.y)<1e-9f?copysignf(1e-9f,d.y):d.y),1/(fabsf(d.z)<1e-9f?copysignf(1e-9f,d.z):d.z)); int st[64],sp=0,h=-1; int n=0; float t=tmax;
  auto kutu=[&](const Dug&b)->float{ float x0=(b.lo[0]-o.x)*id.x,x1=(b.hi[0]-o.x)*id.x,y0=(b.lo[1]-o.y)*id.y,y1=(b.hi[1]-o.y)*id.y,z0=(b.lo[2]-o.z)*id.z,z1=(b.hi[2]-o.z)*id.z; float a=max(max(min(x0,x1),min(y0,y1)),max(min(z0,z1),0.0f)), c=min(min(max(x0,x1),max(y0,y1)),min(max(z0,z1),t)); return a<=c?a:1e30f; };
  if(kutu(D[0])>1e29f) return -1; for(;;){ const Dug&b=D[n]; if(b.say){ for(int i=b.sol;i<b.sol+b.say;i++){ const Tri&q=T[i]; V p=cross(d,q.e2); float de=dot(q.e1,p); if(fabsf(de)<1e-12f) continue; float iv=1/de; V s=o-q.a; float u=dot(s,p)*iv; if(u<0||u>1) continue; V qv=cross(s,q.e1); float v=dot(d,qv)*iv; if(v<0||u+v>1) continue; float tt=dot(q.e2,qv)*iv; if(tt>1e-4f&&tt<t){ if(q.gec && R.f()*255.0f<q.gec) continue; if(any) return i; t=tt; h=i; } } if(!sp) break; n=st[--sp]; }
    else { int l=b.sol; float a=kutu(D[l]), c=kutu(D[l+1]); if(a>1e29f&&c>1e29f){ if(!sp) break; n=st[--sp]; } else if(c>1e29f) n=l; else if(a>1e29f) n=l+1; else if(a<c){ st[sp++]=l+1; n=l; } else { st[sp++]=l; n=l+1; } } }
  th=t; return h; }
static inline V kosinus(V n, float u, float v){ float r=sqrtf(u), f=6.2831853f*v; V a=fabsf(n.y)>0.95f?V(1,0,0):V(0,1,0), t=nrm(cross(a,n)), b=cross(n,t); return nrm(t*(r*cosf(f))+b*(r*sinf(f))+n*sqrtf(max(0.0f,1-u))); }
static V SH; // güneşin yatay yönü
static inline void gok(V d, float w, float*o){ float y=max(0.0f,d.y), z=min(1.0f,powf(y,0.75f)*1.25f); float h=sqrtf(d.x*d.x+d.z*d.z)+1e-6f, c=(d.x*SH.x+d.z*SH.z)/h, b=powf(0.5f+0.5f*c,1.6f); o[0]+=w*(1-z)*b; o[1]+=w*z; o[2]+=w*(1-z)*(1-b); if(d.y<0){ } }
static vector<vector<int>> LG; static float LX0; static const float LH=8; // x boyunca lamba dizini
static inline const vector<int>& yakinL(float x){ int i=(int)((x-LX0)/LH); i=max(0,min((int)LG.size()-1,i)); return LG[i]; }
// lamba ışınımı: şapkalı lamba aşağı saçar
static inline float lamE(const Lam&l, V p, V n, V&w, float&r){ V d=l.p-p; float r2=dot(d,d); r=sqrtf(r2); w=d*(1/r); float c=dot(n,w); if(c<=0) return 0; float y=w.y; float k = l.tur<0.5f ? (y<=-0.05f?0.02f:(0.10f+0.90f*min(1.0f,max(0.0f,(y+0.05f)/0.42f)))) : 1.0f; return l.g*k*c/max(0.04f,r2); }
int main(int ac,char**av){ if(ac<5) return 2; FILE*f=fopen(av[1],"rb"); uint32_t h[4]; fread(h,4,4,f); float g[4]; fread(g,4,4,f); SUN=nrm(V(g[0],g[1],g[2])); SH=nrm(V(SUN.x,0,SUN.z)); int spp=atoi(av[3]), sek=atoi(av[4]); T.resize(h[0]); NP.resize(h[1]); NN.resize(h[1]); L.resize(h[2]);
  { struct R{float v[9],alb,isi;uint8_t t,g;uint16_t p;}; vector<R> q(h[0]); fread(q.data(),sizeof(R),h[0],f); for(uint32_t i=0;i<h[0];i++){ auto&r=q[i]; V a(r.v[0],r.v[1],r.v[2]),b(r.v[3],r.v[4],r.v[5]),c(r.v[6],r.v[7],r.v[8]); T[i]={a,b-a,c-a,r.alb,r.isi,r.t,r.g}; } }
  { vector<float> q(h[1]*6); fread(q.data(),4,q.size(),f); for(uint32_t i=0;i<h[1];i++){ NP[i]=V(q[i*6],q[i*6+1],q[i*6+2]); NN[i]=nrm(V(q[i*6+3],q[i*6+4],q[i*6+5])); } } { vector<float> q(h[2]*6+1); fread(q.data(),4,h[2]*6,f); for(uint32_t i=0;i<h[2];i++) L[i]={V(q[i*6],q[i*6+1],q[i*6+2]),q[i*6+3],q[i*6+4],q[i*6+5]}; } fclose(f);
  kur(); fprintf(stderr,"ucgen %zu dugum %zu nokta %zu lamba %zu\n",T.size(),D.size(),NP.size(),L.size()); LX0=-500; LG.resize((int)(560/LH)+1); for(size_t i=0;i<LG.size();i++){ float x=LX0+(i+0.5f)*LH; vector<pair<float,int>> s; for(size_t j=0;j<L.size();j++){ float d=fabsf(L[j].p.x-x); if(d<46) s.push_back({d,(int)j}); } sort(s.begin(),s.end()); for(auto&q:s) LG[i].push_back(q.second); }
  int N=NP.size(); vector<float> O((size_t)N*8,0.0f); atomic<int> sira(0); int nt=max(1u,thread::hardware_concurrency()); vector<thread> th; for(int w=0;w<nt;w++) th.emplace_back([&,w]{ const int P=256; for(;;){ int a=sira.fetch_add(P); if(a>=N) break; for(int i=a;i<min(N,a+P);i++){ Rng R(i*2654435761ull+99); float*o=&O[(size_t)i*8]; V n=NN[i], p=NP[i]+n*0.012f+V(0,n.y>-0.5f?0.004f:0,0); int ters=0;
          // doğrudan lamba
          for(int j:yakinL(p.x)){ const Lam&l=L[j]; V wi; float r; float e=lamE(l,p,n,wi,r); if(e<2e-5f) continue; int S=r<14?6:3; float g=0; for(int s=0;s<S;s++){ V q=l.p+V(R.f()-0.5f,R.f()-0.5f,R.f()-0.5f)*(l.r*2); V d=q-p; float u=sqrtf(dot(d,d)); float t; if(izle(p,d*(1/u),u-0.12f,true,R,t)<0) g+=1; } o[l.tur<0.5f?4:5]+=e*g/S/3.14159f; }
          { float t; float s=0; for(int k=0;k<4;k++){ V d=nrm(SUN+V(R.f()-0.5f,R.f()-0.5f,R.f()-0.5f)*0.012f); if(dot(n,SUN)>-0.05f && izle(p,d,1e6f,true,R,t)<0) s+=0.25f; } o[6]=s; }
          float ao=0; int m=max(1,(int)sqrtf((float)spp)), M=m*m; for(int k=0;k<M;k++){ float u=((k%m)+R.f())/m, v=((k/m)+R.f())/m; V d=kosinus(n,u,v), q=p; float b=1.0f/M; for(int z=0;z<=sek;z++){ float t; int hh=izle(q,d,1e6f,false,R,t); if(hh<0){ if(d.y>-0.02f) gok(d,b,o); else o[1]+=0; if(z==0) ao+=1; break; } const Tri&tr=T[hh]; if(z==0){ ao+=min(1.0f,t/1.6f); } V tn=nrm(cross(tr.e1,tr.e2)); if(tr.tur==1){ // tek yüzlü ışıyan cam
                  if(dot(tn,d)<0) o[5]+=b*tr.isi; }
                bool arka=dot(tn,d)>0; if(arka){ tn=tn*-1; if(z==0&&!tr.gec&&tr.tur!=2&&t<0.6f) ters++; } V x=q+d*t+tn*0.004f; float al=tr.alb; b*=al; float cs=dot(tn,SUN); float t2; if(cs>0 && izle(x,SUN,1e6f,true,R,t2)<0) o[3]+=b*cs/3.14159f; if(tr.gec && dot(tn,SUN)<0 && izle(x-tn*0.01f,SUN,1e6f,true,R,t2)<0) o[3]+=b*0.6f*(-cs)/3.14159f;
                // yakın lambalardan birini seç
                { const vector<int>&yl=yakinL(x.x); float tp=0; float ag[48]; int mm=min<int>(48,yl.size()); for(int j=0;j<mm;j++){ V wi; float r; ag[j]=lamE(L[yl[j]],x,tn,wi,r); tp+=ag[j]; } if(tp>1e-6f){ float s=R.f()*tp; int j=0; while(j<mm-1&&s>ag[j]){s-=ag[j];j++;} const Lam&l=L[yl[j]]; V dd=l.p-x; float u=sqrtf(dot(dd,dd)); if(izle(x,dd*(1/u),u-0.12f,true,R,t2)<0) o[l.tur<0.5f?4:5]+=b*tp/3.14159f; } }
                if(b<0.004f/M) break; d=kosinus(tn,R.f(),R.f()); q=x; } }
          o[7]=ao/M; if(ters>M*0.45f) o[7]=-1; } } }); for(auto&t:th) t.join();
  // geçersizleri ve gürültüyü yumuşat: aynı düzlemdeki yakın noktalarla ağırlıklı ortalama
  { const float H=0.55f; auto an=[&](V p){ int64_t x=(int64_t)floorf(p.x/H)+100000,y=(int64_t)floorf(p.y/H)+100000,z=(int64_t)floorf(p.z/H)+100000; return (x<<40)|(y<<20)|z; }; unordered_map<int64_t,vector<int>> G; G.reserve(N); for(int i=0;i<N;i++) G[an(NP[i])].push_back(i); vector<float> Y(O.size()); atomic<int> s2(0); th.clear(); float rr=ac>5?atof(av[5]):0.45f; for(int w=0;w<nt;w++) th.emplace_back([&]{ for(;;){ int a=s2.fetch_add(512); if(a>=N) break; for(int i=a;i<min(N,a+512);i++){ float s[8]={0},W=0; V p=NP[i],n=NN[i]; for(int dx=-1;dx<=1;dx++)for(int dy=-1;dy<=1;dy++)for(int dz=-1;dz<=1;dz++){ auto it=G.find(an(p+V(dx*H,dy*H,dz*H))); if(it==G.end()) continue; auto&v=it->second; int ad=max<int>(1,v.size()/60); for(size_t k=0;k<v.size();k+=ad){ int j=v[k]; if(O[(size_t)j*8+7]<0) continue; float c=dot(n,NN[j]); if(c<0.92f) continue; V d=NP[j]-p; float pl=fabsf(dot(d,n)); if(pl>0.03f) continue; float r2=dot(d,d); if(r2>rr*rr) continue; float w2=exp(-r2/(rr*rr*0.22f)); W+=w2; for(int q=0;q<8;q++) s[q]+=w2*O[(size_t)j*8+q]; } } float*o=&O[(size_t)i*8]; if(W<=0 && o[7]<0){ for(int dx=-3;dx<=3;dx++)for(int dy=-3;dy<=3;dy++)for(int dz=-3;dz<=3;dz++){ auto it=G.find(an(p+V(dx*H,dy*H,dz*H))); if(it==G.end()) continue; auto&v=it->second; int ad=max<int>(1,v.size()/24); for(size_t k=0;k<v.size();k+=ad){ int j=v[k]; if(O[(size_t)j*8+7]<0) continue; float c=dot(n,NN[j]); if(c<0.9f) continue; V d=NP[j]-p; if(fabsf(dot(d,n))>0.12f) continue; float r2=dot(d,d); if(r2>2.6f) continue; float w2=1.0f/(0.02f+r2*r2); W+=w2; for(int q=0;q<8;q++) s[q]+=w2*O[(size_t)j*8+q]; } } } if(W>0) for(int q=0;q<8;q++) Y[(size_t)i*8+q]=s[q]/W; else for(int q=0;q<8;q++) Y[(size_t)i*8+q]=q==7?max(0.0f,o[7]):o[q]; } } }); for(auto&t:th) t.join(); O.swap(Y); }
  f=fopen(av[2],"wb"); fwrite(O.data(),4,O.size(),f); fclose(f); return 0; }
