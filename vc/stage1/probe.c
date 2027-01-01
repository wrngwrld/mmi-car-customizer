/* MU1329 only. Posts a parked test to a managed window for at most 60 seconds. */
#define _POSIX_C_SOURCE 200112L
#include <EGL/egl.h>
#include <GLES2/gl2.h>
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
#include <signal.h>
#include <string.h>
#include <unistd.h>

static void step(const char *name) {
    printf("VC step: %s\n",name);
    fflush(stdout);
}

static int failed(const char *name, long rc) {
    fprintf(stderr,"VC error: %s returned %ld\n",name,rc);
    return 1;
}

static int failed_dl(const char *name) {
    const char *detail=dlerror();
    fprintf(stderr,"VC error: %s returned NULL: %s\n",name,detail ? detail : "no loader diagnostic");
    return 1;
}

static int failed_egl(const char *name, long rc) {
    fprintf(stderr,"VC error: %s returned %ld, eglGetError()=0x%x\n",
            name,rc,(unsigned)eglGetError());
    return 1;
}

static int failed_gl(const char *name, long rc, GLenum error) {
    fprintf(stderr,"VC error: %s returned %ld, glGetError()=0x%x\n",
            name,rc,(unsigned)error);
    return 1;
}

static int failed_gl_void(const char *name, GLenum error) {
    fprintf(stderr,"VC error: %s (void), glGetError()=0x%x\n",name,(unsigned)error);
    return 1;
}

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
    step("dlopen libscreen.so.1");
    void *lib=dlopen("libscreen.so.1", RTLD_NOW);
    if (!lib) return failed_dl("dlopen libscreen.so.1");
    step("dlsym screen_set_window_property_iv");
    screen_set_window_property set=(screen_set_window_property)dlsym(lib,"screen_set_window_property_iv");
    if (!set) return failed_dl("dlsym screen_set_window_property_iv");
    int operation=PROBE_SCREEN_SOURCE_OVER;
    step("screen_set_window_property_iv(17, 2)");
    int rc=set(window,PROBE_SCREEN_PROPERTY_TRANSPARENCY,&operation);
    printf("screen_set_window_property_iv(17, 2): %d\n",rc);
    fflush(stdout);
    return rc ? failed("screen_set_window_property_iv(17, 2)",rc) : 0;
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
    if (argc != 4) {
        fprintf(stderr,"VC error: expected 3 arguments, got %d\n",argc-1);
        return 2;
    }
    int overlay = !strcmp(argv[2],"overlay");
    int pattern = !strcmp(argv[2],"pattern");
    if (!overlay && !pattern && strcmp(argv[2],"performance")) {
        fprintf(stderr,"VC error: unknown mode %s\n",argv[2]);
        return 2;
    }
    if (signal(SIGTERM,stop)==SIG_ERR) return failed("signal(SIGTERM)",-1);
    alarm(60);
    long id = strtol(argv[1], &end, 10);
    if (end==argv[1] || *end || id < 1 || id > 255) {
        fprintf(stderr,"VC error: invalid window number %s\n",argv[1]);
        return 2;
    }

    step("dlopen libdisplayinit.so");
    void *lib = dlopen("/eso/lib/libdisplayinit.so", RTLD_NOW);
    if (!lib) return failed_dl("dlopen libdisplayinit.so");
    step("dlsym display_init");
    init_display init = (init_display)dlsym(lib, "display_init");
    if (!init) return failed_dl("dlsym display_init");
    step("dlsym display_create_window");
    create_window create = (create_window)dlsym(lib, "display_create_window");
    if (!create) return failed_dl("dlsym display_create_window");
    step("display_init");
    int rc=init(0,0);
    if (rc!=1) return failed("display_init",rc);

    step("eglGetDisplay");
    EGLDisplay display = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (display == EGL_NO_DISPLAY) return failed_egl("eglGetDisplay",0);
    EGLint config_attrs[] = {EGL_SURFACE_TYPE,EGL_WINDOW_BIT,EGL_RENDERABLE_TYPE,
        EGL_OPENGL_ES2_BIT,EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_ALPHA_SIZE,8,EGL_NONE};
    EGLint context_attrs[] = {EGL_CONTEXT_CLIENT_VERSION,2,EGL_NONE};
    EGLConfig cfg;
    EGLint count=0;
    step("eglInitialize");
    rc=eglInitialize(display,0,0);
    if (!rc) return failed_egl("eglInitialize",rc);
    step("eglBindAPI");
    rc=eglBindAPI(EGL_OPENGL_ES_API);
    if (!rc) return failed_egl("eglBindAPI",rc);
    step("eglChooseConfig");
    rc=eglChooseConfig(display,config_attrs,&cfg,1,&count);
    if (!rc) return failed_egl("eglChooseConfig",rc);
    if (!count) {
        fprintf(stderr,"VC error: eglChooseConfig returned %d, config count %d, eglGetError()=0x%x\n",
                rc,(int)count,(unsigned)eglGetError());
        return 1;
    }

    EGLNativeWindowType native = (EGLNativeWindowType)0;
    void *window_handle = NULL;
    step("display_create_window");
    rc=create(display,cfg,1440,542,(int)id,&native,&window_handle);
    if (rc!=1) return failed("display_create_window",rc);
    if (!native) {
        fprintf(stderr,"VC error: display_create_window returned %d with no native window\n",rc);
        return 1;
    }
    if (overlay) {
        step("Transparenz / transparency");
        if (window_handle != (void *)native) {
            fprintf(stderr,"VC error: display_create_window returned %d with differing window handles\n",rc);
            return 1;
        }
        rc=set_transparency(window_handle);
        if (rc) return rc;
    }

    step("eglCreateWindowSurface");
    EGLSurface surface = eglCreateWindowSurface(display,cfg,native,NULL);
    if (surface == EGL_NO_SURFACE) return failed_egl("eglCreateWindowSurface",0);
    step("eglCreateContext");
    EGLContext context = eglCreateContext(display,cfg,EGL_NO_CONTEXT,context_attrs);
    if (context == EGL_NO_CONTEXT) return failed_egl("eglCreateContext",0);
    step("eglMakeCurrent");
    rc=eglMakeCurrent(display,surface,surface,context);
    if (!rc) return failed_egl("eglMakeCurrent",rc);
    step("eglSwapInterval");
    rc=eglSwapInterval(display,2);
    if (!rc) failed_egl("eglSwapInterval",rc);
    step("glViewport");
    glViewport(0,0,1440,542);
    GLenum gl_error=glGetError();
    if (gl_error!=GL_NO_ERROR) return failed_gl_void("glViewport",gl_error);
    step("init_performance");
    rc=init_performance();
    gl_error=glGetError();
    if (!rc || gl_error!=GL_NO_ERROR) return failed_gl("init_performance",rc,gl_error);
    struct timespec begin, now;
    step("clock_gettime (start)");
    rc=clock_gettime(CLOCK_MONOTONIC,&begin);
    if (rc) return failed("clock_gettime (start)",rc);
    unsigned frames = 0;
    double elapsed = 0;
    int phase=0, posted_phase=0;
    step("erster Frame / first frame");
    do {
        phase=read_phase(argv[3],phase);
        draw_performance(elapsed,overlay,pattern,phase);
        glFinish();
        gl_error=glGetError();
        if (gl_error!=GL_NO_ERROR) return failed_gl_void("draw_performance/glFinish",gl_error);
        rc=eglSwapBuffers(display,surface);
        if (!rc) return failed_egl("eglSwapBuffers",rc);
        rc=clock_gettime(CLOCK_MONOTONIC,&now);
        if (rc) return failed("clock_gettime (frame)",rc);
        elapsed = (now.tv_sec-begin.tv_sec)+(now.tv_nsec-begin.tv_nsec)/1e9;
        if (++frames == 1) { puts("VC probe posted first frame"); fflush(stdout); }
        if (phase != posted_phase) {
            printf("VC phase %c posted\n",phase);
            fflush(stdout);
            posted_phase=phase;
        }
    } while (!stopping && elapsed < 59);
    printf("VC probe: %u frames in %.2fs (%.1f fps)\n", frames,elapsed,elapsed>0 ? frames/elapsed : 0.0);
    step("eglMakeCurrent (release)");
    rc=eglMakeCurrent(display,EGL_NO_SURFACE,EGL_NO_SURFACE,EGL_NO_CONTEXT);
    if (!rc) return failed_egl("eglMakeCurrent (release)",rc);
    step("eglDestroyContext");
    rc=eglDestroyContext(display,context);
    if (!rc) return failed_egl("eglDestroyContext",rc);
    step("eglDestroySurface");
    rc=eglDestroySurface(display,surface);
    if (!rc) return failed_egl("eglDestroySurface",rc);
    step("eglTerminate");
    rc=eglTerminate(display);
    if (!rc) return failed_egl("eglTerminate",rc);
    return 0;
}
