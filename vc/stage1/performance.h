/* The parked test uses the same drawing code as the VC simulator. */
#include "../dash.h"
#include "overlay.h"

static GLuint performance_program;

static GLuint compile_shader(GLenum type, const char *source) {
    GLuint shader = glCreateShader(type);
    GLint ok;
    glShaderSource(shader,1,&source,NULL);
    glCompileShader(shader);
    glGetShaderiv(shader,GL_COMPILE_STATUS,&ok);
    if (!ok) { glDeleteShader(shader); return 0; }
    return shader;
}

static int init_performance(void) {
    GLuint vertex = compile_shader(GL_VERTEX_SHADER,
        "attribute vec2 pos; attribute vec2 uv; varying vec2 tex;"
        "void main(){tex=uv; gl_Position=vec4(pos,0.,1.);}");
    GLuint fragment = compile_shader(GL_FRAGMENT_SHADER,
        "precision mediump float; varying vec2 tex; uniform sampler2D frame;"
        "void main(){gl_FragColor=texture2D(frame,tex);}");
    if (!vertex || !fragment) return 0;
    performance_program = glCreateProgram();
    glAttachShader(performance_program,vertex);
    glAttachShader(performance_program,fragment);
    glBindAttribLocation(performance_program,0,"pos");
    glBindAttribLocation(performance_program,1,"uv");
    glLinkProgram(performance_program);
    glDeleteShader(vertex);
    glDeleteShader(fragment);
    GLint linked;
    glGetProgramiv(performance_program,GL_LINK_STATUS,&linked);
    if (!linked) return 0;
    GLuint texture;
    glGenTextures(1,&texture);
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D,texture);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE);
    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE);
    glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA,VC_W,VC_H,0,GL_RGBA,GL_UNSIGNED_BYTE,NULL);
    glUseProgram(performance_program);
    glUniform1i(glGetUniformLocation(performance_program,"frame"),0);
    return 1; /* The caller reads and logs the GL error. */
}

static void present_frame(void) {
    static const GLfloat positions[]={-1,-1, 1,-1, -1,1, 1,1};
    static const GLfloat texcoords[]={0,1, 1,1, 0,0, 1,0};
    glEnableVertexAttribArray(0);
    glEnableVertexAttribArray(1);
    glVertexAttribPointer(0,2,GL_FLOAT,GL_FALSE,0,positions);
    glVertexAttribPointer(1,2,GL_FLOAT,GL_FALSE,0,texcoords);
    glDrawArrays(GL_TRIANGLE_STRIP,0,4);
}

static void draw_performance(double elapsed, int overlay, int pattern, int phase) {
    static int previous=-1, previous_phase=-1;
    int tick=(int)(elapsed*15);
    if (tick!=previous || phase!=previous_phase) {
        int rpm=1050+tick%100*36;
        if (overlay) draw_overlay(rpm,phase);
        else if (pattern) {
            __builtin_memset(vc_frame,0,sizeof(vc_frame));
            uint32_t white = vc_rgb(255,255,255);
            vc_bar(0,0,VC_W,5,0,white);
            vc_bar(0,VC_H-5,VC_W,5,0,white);
            vc_bar(0,0,5,VC_H,0,white);
            vc_bar(VC_W-5,0,5,VC_H,0,white);
            vc_bar(710,261,20,20,0,white);
            vc_bar(320+(tick*16)%780,304,16,12,0,vc_rgb(255,51,38));
        } else vc_draw((vc_values){0,0,rpm, 20+tick%100/2, 45+tick%100,
                                 170+tick%100/2, 0, VC_NONE},
                     VC_TEST_SCALE_END,VC_TEST_RED_START,1);
        if (!overlay && (phase=='A' || phase=='B'))
            vc_text(phase=='A' ? "TEST   Phase A" : "TEST   Phase B",1,720,70,255);
        glTexSubImage2D(GL_TEXTURE_2D,0,0,0,VC_W,VC_H,GL_RGBA,GL_UNSIGNED_BYTE,vc_frame);
        previous=tick;
        previous_phase=phase;
    }
    present_frame();
}
