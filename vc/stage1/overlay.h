/* Shared by the QNX probe and the offline compositing preview. */
#define VC_TEST_SCALE_END 5000
#define VC_TEST_RED_START 4200

static void draw_overlay(int rpm, int phase) {
    __builtin_memset(vc_frame,0,sizeof(vc_frame));
    if (phase != 'A' && phase != 'B') return;
    vc_bow(rpm,VC_TEST_SCALE_END,VC_TEST_RED_START);
    const int centers[]={453,720,987};
    const uint32_t samples[]={0xff20d8ff,0x80106c80,0x8020d8ff};
    const char *de[]={"DECKEND","50% VORMULT.","50% OHNE"};
    const char *en[]={"Opaque","Premultiplied","Straight alpha"};
    for (int i=0;i<3;i++) {
        int x=centers[i];
        vc_bar(x-119,252,238,79,0,samples[i]);
        /* Opaque labels keep both test swatches unambiguous. */
        vc_bar(x-119,331,238,51,0,vc_rgb(12,14,18));
        vc_text(de[i],2,x,350,255);
        vc_text(en[i],2,x,375,231);
    }
    vc_bar(419,187,602,58,0,vc_rgb(12,14,18));
    vc_text(phase=='A' ? "TEST   Phase A" : "TEST   Phase B",1,720,215,255);
    vc_text("Testskala / Example scale 5000 /min",2,720,238,238);
}
