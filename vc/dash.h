/* The 1440 x 542 map layer only. The instruments, status and warnings belong to Audi. */
#include <stdint.h>
#ifndef __wasm__
#include <string.h>
#endif
#include "art.h"
#define VC_W 1440
#define VC_H 542
#define VC_NONE (-32768)
typedef struct { int speed, miles, rpm, boost100, power, torque, g100, elapsed100; } vc_values;
static uint32_t vc_base[VC_H][VC_W], vc_frame[VC_H][VC_W];
/* Little endian RGBA */
static uint32_t vc_rgb(int r, int g, int b) {
    return 0xff000000u | r | (g << 8) | (b << 16);
}
static int vc_width(const char *s, int font) {
    int w = 0;
    while (*s) w += glyphs[font][(unsigned char)*s++].advance;
    return w;
}
static void vc_text(const char *s, int font, int x, int y, int brightness) {
    x -= vc_width(s, font)/2;
    while (*s) {
        const struct glyph *g = &glyphs[font][(unsigned char)*s++];
        const unsigned char *p = pixels + g->start;
        int left = x + (g->advance - g->w)/2;
        for (int j=0; j<g->h; j++) for (int i=0; i<g->w; i++) {
            int a = *p++, py = y + g->top + j;
            if (!a || (unsigned)py>=VC_H || (unsigned)(left+i)>=VC_W) continue;
            uint32_t *dst = &vc_frame[py][left+i], b = *dst;
            int k = a*brightness, t = 255-a;
            uint32_t alpha = a+t*(b>>24)/255;
            *dst = (alpha<<24) | (uint32_t)((k+t*(b&255))/255) |
                   ((uint32_t)((k+t*((b>>8)&255))/255)<<8) |
                   ((uint32_t)((k+t*((b>>16)&255))/255)<<16);
        }
        x += g->advance;
    }
}
static void vc_bar(int x, int y, int w, int h, int slant, uint32_t c) {
    for (int j=0; j<h; j++) for (int i=0; i<w; i++) {
        int px = x+i-j*slant/h;
        if ((unsigned)px<VC_W && (unsigned)(y+j)<VC_H) vc_frame[y+j][px] = c;
    }
}
static void vc_number(char *text, int n, int decimals) {
    if (n == VC_NONE) { text[0]=text[1]='-'; text[2]=0; return; }
    if (n<0) { *text++='-'; n=-n; }
    int scale=decimals ? 100 : 1;
    while (n/scale>=10) scale*=10;
    for (;scale;scale/=10) {
        if (decimals && scale==10) *text++='.';
        *text++='0'+n/scale%10;
    }
    *text=0;
}
static void vc_value(int n, int decimals, int x, const char *unit) {
    char text[24];
    vc_number(text,n,decimals);
    int w = vc_width(text,1), u = vc_width(unit,3);
    vc_text(text,1,x-(u+6)/2,374,255);
    vc_text(unit,3,x+(w+6)/2,374,224);
}
static void vc_bow(int rpm, int scale_end, int red_start) {
    if (scale_end<=0) return;
    int position = rpm >= scale_end ? 2240 : rpm >= 0 ? rpm*2240/scale_end : -10;
    for (int x=135;x<1305;x++) {
        int shoulder=x<390 ? 390-x : x>1050 ? x-1050 : 0;
        int top=82+shoulder*7/15;
        for (int j=-3;j<26;j++) {
            int u=(x-160)*2+j;
            if (u<0 || u>=2240) continue;
            int segment=u/32, lit=u<position;
            if (__builtin_abs(u-position)<5)
                vc_frame[top+j][x]=0xffffffff;
            else if (j>=0 && j<23 && u%32<25)
                vc_frame[top+j][x]=lit ? vc_rgb(238,69+(23-j)*2,54) :
                    segment*scale_end>=red_start*70 ? vc_rgb(133,40,37) : vc_rgb(78,79,85);
        }
    }
    for (int i=1;i<=6 && i*1000<=scale_end;i++) {
        int x=160+(2240*i*1000/scale_end-11)/2;
        int shoulder=x<390 ? 390-x : x>1050 ? x-1050 : 0;
        char num[]={(char)('0'+i),0};
        vc_text(num,1,x,133+shoulder*7/15,231);
    }
}

static void vc_draw(vc_values v, int scale_end, int red_start, int german) {
    static int baked=-1;
    if (baked!=german) {
        for (int y=0;y<VC_H;y++) for (int x=0;x<VC_W;x++) {
            int dx=x-720, dy=y-242;
            int glow=42-dx*dx/10000-dy*dy/510;
            if (glow<0) glow=0;
            vc_frame[y][x] = vc_rgb(5+glow,6+glow/5,8+glow/6);
        }
        for (int x=330;x<1110;x++) vc_frame[311][x]=vc_rgb(81,43,43);
        for (int i=0;i<5;i++) {
            int x=396+162*i;
            vc_bar(x-57,384,114,2,0,vc_rgb(58,62,69));
        }
        vc_text(german ? "Ladedruck" : "Boost",2,558,339,221);
        vc_text(german ? "Leistung" : "Power",2,720,339,221);
        vc_text(german ? "Drehmoment" : "Torque",2,882,339,221);
        vc_text(german ? "G-Kraft" : "G-force",2,1044,339,221);
        __builtin_memcpy(vc_base,vc_frame,sizeof(vc_base));
        baked=german;
    } else __builtin_memcpy(vc_frame,vc_base,sizeof(vc_base));
    vc_bow(v.rpm,scale_end,red_start);
    char speed[16];
    vc_number(speed,v.speed<0 ? VC_NONE : v.speed,0);
    vc_text(speed,0,720,287,255);
    vc_text(v.miles ? "mph" : "km/h",2,766+vc_width(speed,0)/2,286,245);
    vc_text(v.miles ? "0-60" : "0-100",2,396,339,221);
    if (v.elapsed100==-1) vc_text(german ? "Bereit" : "Ready",2,396,372,255);
    else vc_value(v.elapsed100,1,396,"s");
    vc_value(v.boost100,1,558,"bar");
    vc_value(v.power,0,720,v.miles ? "bhp" : "PS");
    vc_value(v.torque,0,882,"Nm");
    vc_value(v.g100,1,1044,"g");
}
