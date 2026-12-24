/* Çok kartlı kutuda her tarayıcı süreci tek ekran kartı görsün: KART dışındaki /dev/nvidiaN dosyaları açılmaz (numaralar için: ls /dev/nvidia*, ardışık olmayabilir).
   Kutuda derleyici yoksa: python3 -m venv z && z/bin/pip install ziglang && z/bin/python -m ziglang cc -target x86_64-linux-gnu.2.31 -O2 -shared -fPIC -o kart.so kart.c -ldl
   Kullanım: KART=2 LD_PRELOAD=./kart.so /opt/tarayici/v/bin/python kos.py */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <stdarg.h>
#include <stdlib.h>
#include <string.h>
static int yasak(const char *p){ if(!p||strncmp(p,"/dev/nvidia",11)||p[11]<'0'||p[11]>'9') return 0; const char *k=getenv("KART"); return k && strcmp(p+11,k)!=0; }
#define MOD mode_t m=0; if(f&(O_CREAT|O_TMPFILE)){ va_list a; va_start(a,f); m=va_arg(a,int); va_end(a);}
#define AC(ad) int ad(const char *p,int f,...){ MOD static int(*g)(const char*,int,...); if(!g) g=dlsym(RTLD_NEXT,#ad); if(yasak(p)){ errno=ENODEV; return -1; } return g(p,f,m); }
#define ACAT(ad) int ad(int d,const char *p,int f,...){ MOD static int(*g)(int,const char*,int,...); if(!g) g=dlsym(RTLD_NEXT,#ad); if(yasak(p)){ errno=ENODEV; return -1; } return g(d,p,f,m); }
AC(open) AC(open64) ACAT(openat) ACAT(openat64)
