/* A–B finish: AC's AI races through the finish gate of a Map2Lap Route.
   AIDriver::getLABraking looks 300 m down the AI line in 4 m steps and brakes for the slowest place it
   finds, from AISpline::getCornerRadiusAt over a window of 15 m either side. Past the end of an open line
   every point is the line's last one, so the radius there comes out near 0: the AI plans a stop at the
   line's end as at a wall. And at the last point AISpline::getPayloadIndices blends the direction towards
   the line's first point, so a car beside the line (a follower) sees a kink in the last 15 m. A Map2Lap
   line ends a runout after the finish gate (101 m on Möderndorf, 11 m on Heiligenblut), so at 200 km/h
   the AI braked before the gate (measured on Möderndorf: from 198 to 167 km/h at the gate).
   The radius call of that loop goes to end_radius instead: where the window reaches the end of an open
   line it returns 10000, the game's radius of a straight, while the car is in a race it has not
   finished. After its finish the game's stop at the end stands; the track script parks a finisher in
   its pit at once.
   The race server's AI does the same (map2lap-server: `AiDriver::set_open_finish` in its rustyAC). */
enum { LA_RADIUS_CALL = 0x29dc05, CORNER_RADIUS = 0x2a6bb0, SPLINE_IS_CLOSED = 0x1ee310, SPLINE_LENGTH = 0x1ee3a0 };
static const unsigned char la_radius_call[] = {0xe8,0xa6,0x8f,0x00,0x00};  // call AISpline::getCornerRadiusAt

static unsigned char *open_finish_base;
static unsigned char *open_finish_page;  // the stub, within rel32 reach of acs.exe; kept for the process
static unsigned char open_finish_patch[sizeof(la_radius_call)];
static bool open_finish_on;

/* Whether driver (an AIDriver) sees a straight where the radius window, reaching to spline position
   reach (n + dist / length), meets the end of its open line: its car (+0x1a8) is in a race
   (PhysicsEngine +0x138, sessionInfo.type +0x170 == 3) whose laps (+0x188) it has not all driven
   (Car +0x204, the lap count AIDriver::acquireControls compares with them). Pure. */
static bool through_end(const unsigned char *driver, float reach, bool closed) {
    if (closed || !(reach >= 1.f)) return false;
    const unsigned char *car = *(const unsigned char *const *)(driver + 0x1a8);
    const unsigned char *engine = *(const unsigned char *const *)(car + 0x138);
    int32_t type = *(const int32_t *)(engine + 0x170), laps = *(const int32_t *)(engine + 0x188);
    uint32_t done = *(const uint32_t *)(car + 0x204);
    return type == 3 && laps > 0 && done < (uint32_t)laps;
}

typedef float (*CornerRadius)(const void *, float, float, float, float);
typedef bool (*IsClosed)(const void *);
typedef float (*Length)(const void *);

/* AISpline::getCornerRadiusAt(spline, n, dist, offset, margin), seen by driver (the stub passes rbx,
   which getLABraking keeps its AIDriver in). Spline::isClosed and Spline::getLength read the inner
   spline at +0x50, as getCornerRadiusAt does itself; the one compares the first and last point, the
   other returns the stored length. */
static float end_radius(const unsigned char *spline, float n, float dist, float offset, float margin,
                        const unsigned char *driver) {
    float radius = ((CornerRadius)(void *)(open_finish_base + CORNER_RADIUS))(spline, n, dist, offset, margin);
    float length = ((Length)(void *)(open_finish_base + SPLINE_LENGTH))(spline + 0x50);
    if (!(length > 0.f)) return radius;
    float reach = n + dist / length;
    if (!(reach >= 1.f)) return radius;  // most calls: the end is out of the window
    bool closed = ((IsClosed)(void *)(open_finish_base + SPLINE_IS_CLOSED))(spline + 0x50);
    return through_end(driver, reach, closed) ? 10000.f : radius;
}

static const wchar_t *open_finish_gate(void) { return race_gate(false, false); }

/* The stub: a Win64 frame for end_radius with the caller's margin as its 5th and rbx as its 6th
   argument; xmm1-3 pass through. At entry rsp is 8 below a 16-byte boundary, so after sub 0x38 the
   call is aligned. No unwind data: nothing that walks the stack (rollover's check) runs below it. */
static void write_finish_stub(unsigned char *at) {
    static const unsigned char frame[] = {
        0x48,0x83,0xec,0x38,            // sub rsp, 0x38
        0x48,0x8b,0x44,0x24,0x60,       // mov rax, [rsp+0x60]   (the caller's [rsp+0x20]: margin)
        0x48,0x89,0x44,0x24,0x20,       // mov [rsp+0x20], rax
        0x48,0x89,0x5c,0x24,0x28,       // mov [rsp+0x28], rbx   (the AIDriver)
        0x48,0xb8                       // mov rax, end_radius
    };
    static const unsigned char back[] = {0xff,0xd0, 0x48,0x83,0xc4,0x38, 0xc3};  // call rax; add rsp, 0x38; ret
    uintptr_t handler = (uintptr_t)end_radius;
    size_t n = 0;
    for (size_t i = 0; i < sizeof(frame); ++i) at[n++] = frame[i];
    for (size_t i = 0; i < sizeof(handler); ++i) at[n++] = (unsigned char)(handler >> (8*i));
    for (size_t i = 0; i < sizeof(back); ++i) at[n++] = back[i];
}

static const wchar_t *open_finish_start(unsigned char *base) {
    unsigned long old;
    if (!open_finish_page && !(open_finish_page = (unsigned char *)page_near(base))) return L"off: no page";
    if (!VirtualProtect(open_finish_page, 4096, 0x04 /* PAGE_READWRITE */, &old)) return L"off: page";
    write_finish_stub(open_finish_page);
    if (!VirtualProtect(open_finish_page, 4096, 0x20 /* PAGE_EXECUTE_READ */, &old) ||
        !FlushInstructionCache(GetCurrentProcess(), open_finish_page, 4096)) return L"off: page";
    unsigned char *at = base + LA_RADIUS_CALL;
    open_finish_patch[0] = 0xe8;
    if (!rel32(at + sizeof(la_radius_call), open_finish_page, open_finish_patch + 1)) return L"off: stub reach";
    open_finish_base = base;
    if (!change_instructions(at, la_radius_call, open_finish_patch, sizeof(la_radius_call))) {
        open_finish_base = NULL;
        return L"off: code differs/write";
    }
    open_finish_on = true;
    return L"active";
}

static bool open_finish_stop(void) {
    if (open_finish_on && !change_instructions(open_finish_base + LA_RADIUS_CALL, open_finish_patch,
                                               la_radius_call, sizeof(la_radius_call))) return false;
    open_finish_on = false;
    return true;
}
