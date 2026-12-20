// VoiceOfTheStarship DSP adapted from Airwindows, Copyright (c) 2016 airwindows
// Copyright (c) 2018 Chris Johnson. MIT, see LICENSE
// Build with -fwrapv for the original signed 32-bit recurrence.
struct Channel {
    unsigned seed;
    bool up;
    double walk, pole[2], history[10];
    float tick(bool center, int bank, double cutoff, double width, double trim) {
        if (center) up = walk < 0;
        walk += (up ? 1. : -1.) * (double(seed)/4294967295.);
        up = !up;
        double &v = pole[bank];
        v = (1-cutoff)*v + cutoff*walk;
        for(int i=9;i>0;--i) history[i]=history[i-1];
        history[0]=v;
        double sum=0;
        for(int i=0;i<width;++i)
            sum += history[i]*((width-i>1?1:width-i)/width);
        double y=sum*.1*(1-cutoff)/trim;
        seed ^= seed<<13;
        seed ^= seed>>17;
        seed ^= seed<<5;
        unsigned exp = (__builtin_bit_cast(unsigned,float(y)) >> 23) & 255;
        int e = exp ? int(exp)-126 : 0;
        double scale=__builtin_bit_cast(double, (unsigned long long)(1023+62+e)<<52);
        return y+(double(seed)-2147483647.)*5.5e-36*scale;
    }
};
static Channel left,right;
static int pos=99999999, countdown, bank;
static float out[256];
extern "C" void init(unsigned l,unsigned r) { left.seed=l; right.seed=r; }
extern "C" float* render(int mode,int frames) {
    constexpr int low[]={1,2,3,4,5,6,7,11,13,17,19,23,31,53,71,113,1151};
    constexpr int high[]={11,23,37,43,59,67,79,113,131,173,191,233,311,541,719,1151,11517};
    static int prev;
    if(prev!=mode) {
        left=Channel{left.seed,left.up};
        right=Channel{right.seed,right.up};
        prev=mode;
    }
    int k=low[mode];
    double trim=__builtin_sqrt(double(k));
    for(int i=0;i<frames;i++) {
        double a=out[i], c=.89*a+.1, w=10-9*a;
        c=c*c*c;
        bool center=--countdown<0;
        if(center) {
            ++pos;
            int n=pos*pos%170003;
            n=n*n%17011;
            n=n*n%1709;
            n=n*n%high[mode];
            countdown=n*n%k;
        }
        out[i]=left.tick(center,bank,c,w,trim);
        out[i+128]=right.tick(center,bank,c,w,trim);
        bank^=1;
    }
    return out;
}

