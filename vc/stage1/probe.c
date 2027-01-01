/* MU1329 only. Posts a parked test to a managed window for at most 60 seconds. */
#define _POSIX_C_SOURCE 200112L
#include <EGL/egl.h>
#include <GLES2/gl2.h>
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
#include <signal.h>
#include <unistd.h>
#include "performance.h"

typedef int (*init_display)(int, int);
typedef int (*create_window)(EGLDisplay, EGLConfig, int, int, int,
                             EGLNativeWindowType *, void **);

/* A second process can always restore the map even if this one crashes. */
static volatile sig_atomic_t stopping;
static void stop(int sig) { (void)sig; stopping=1; }

typedef int (*screen_set_window_property)(void *, int, const int *);
enum { PROBE_SCREEN_PROPERTY_TRANSPARENCY=17, PROBE_SCREEN_SOURCE_OVER=2 };

static int set_transparency(void *window) {
    void *lib=dlopen("libscreen.so.1", RTLD_NOW);
    screen_set_window_property set=lib ?
        (screen_set_window_property)dlsym(lib,"screen_set_window_property_iv") : NULL;
    int operation=PROBE_SCREEN_SOURCE_OVER;
    int rc=set ? set(window,PROBE_SCREEN_PROPERTY_TRANSPARENCY,&operation) : -1;
    printf("screen_set_window_property_iv(17, 2): %d\n",rc);
    fflush(stdout);
    return rc;
}

static int read_phase(const char *path, int prior) {
    FILE *f=fopen(path,"r");
    if (!f) return prior;
    int next=fgetc(f);
    fclose(f);
    return next=='A' || next=='B' ? next : prior;
}

int main(int argc, char **argv) {
    char *end;
    if (argc != 4) return 2;
    int overlay = !strcmp(argv[2],"overlay");
    int pattern = !strcmp(argv[2],"pattern");
    if (!overlay && !pattern && strcmp(argv[2],"performance")) return 2;
    signal(SIGTERM,stop);
    alarm(60);
    long id = strtol(argv[1], &end, 10);
    if (*end || id < 1 || id > 255) return 2;
    void *lib = dlopen("/eso/lib/libdisplayinit.so", RTLD_NOW);
    if (!lib) { fprintf(stderr, "%s\n",dlerror()); return 1; }
    init_display init = (init_display)dlsym(lib, "display_init");
    create_window create = (create_window)dlsym(lib, "display_create_window");
    if (!init || !create || !init(0,0)) return 1;

    EGLDisplay display = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    EGLint config_attrs[] = {EGL_SURFACE_TYPE,EGL_WINDOW_BIT,EGL_RENDERABLE_TYPE,
        EGL_OPENGL_ES2_BIT,EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_ALPHA_SIZE,8,EGL_NONE};
    EGLint context_attrs[] = {EGL_CONTEXT_CLIENT_VERSION,2,EGL_NONE};
    EGLConfig cfg;
    EGLint count;
    if (display == EGL_NO_DISPLAY || !eglInitialize(display,0,0) ||
        !eglBindAPI(EGL_OPENGL_ES_API) ||
        !eglChooseConfig(display,config_attrs,&cfg,1,&count) || !count) return 1;

    EGLNativeWindowType native = (EGLNativeWindowType)0;
    void *window_handle = NULL;
    if (!create(display,cfg,1440,542,(int)id,&native,&window_handle) || !native) return 1;
    if (overlay && (window_handle != (void *)native || set_transparency(window_handle))) {
        fputs("Overlay window handle or transparency setup failed\n",stderr);
        return 1;
    }
    EGLSurface surface = eglCreateWindowSurface(display,cfg,native,NULL);
    EGLContext context = eglCreateContext(display,cfg,EGL_NO_CONTEXT,context_attrs);
    if (surface == EGL_NO_SURFACE || context == EGL_NO_CONTEXT ||
        !eglMakeCurrent(display,surface,surface,context)) return 1;
    eglSwapInterval(display,2);
    glViewport(0,0,1440,542);
    if (!init_performance()) return 1;
    struct timespec begin, now;
    if (clock_gettime(CLOCK_MONOTONIC,&begin)) return 1;
    unsigned frames = 0;
    double elapsed = 0;
    int phase=0, posted_phase=0;
    do {
        phase=read_phase(argv[3],phase);
        draw_performance(elapsed,overlay,pattern,phase);
        glFinish();
        if (glGetError() != GL_NO_ERROR || !eglSwapBuffers(display,surface) ||
            clock_gettime(CLOCK_MONOTONIC,&now)) return 1;
        elapsed = (now.tv_sec-begin.tv_sec)+(now.tv_nsec-begin.tv_nsec)/1e9;
        if (++frames == 1) { puts("VC probe posted first frame"); fflush(stdout); }
        if (phase != posted_phase) {
            printf("VC phase %c posted\n",phase);
            fflush(stdout);
            posted_phase=phase;
        }
    } while (!stopping && elapsed < 59);
    printf("VC probe: %u frames in %.2fs (%.1f fps)\n", frames,elapsed,frames/elapsed);
    eglMakeCurrent(display,EGL_NO_SURFACE,EGL_NO_SURFACE,EGL_NO_CONTEXT);
    eglDestroyContext(display,context);
    eglDestroySurface(display,surface);
    eglTerminate(display);
    return 0;
}
