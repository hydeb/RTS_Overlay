// CI-only system WebKit check. A temporary view, no Safari automation or profile.
#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>
#import <dispatch/dispatch.h>

static void requireResult(id result, NSError *error, const char *stage) {
    if (error || ![result isKindOfClass:[NSNumber class]] || ![result boolValue]) {
        fprintf(stderr, "WebKit failed during %s (error code %ld)\n", stage, (long)error.code);
        exit(1);
    }
}

@interface LocalProbe : NSObject <WKNavigationDelegate>
@end

@implementation LocalProbe
- (void)webView:(WKWebView *)view didFinishNavigation:(WKNavigation *)navigation {
    NSString *start = @"(() => {"
        "const get = id => document.getElementById(id);"
        "if (get('title').textContent !== 'Scout Rush' || get('library').childElementCount !== 8) return false;"
        "get('next').click(); get('compact').click(); get('play').click();"
        "return get('stage').textContent.startsWith('Step 2 of') && get('restore').offsetWidth > 0 && "
        "get('play').getAttribute('aria-label') === 'Pause timer' && "
        "get('panel').scrollWidth <= get('panel').clientWidth + 1; })()";
    [view evaluateJavaScript:start completionHandler:^(id result, NSError *error) {
        requireResult(result, error, "startup / step / compact mode");
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 3 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            NSString *finish = @"(() => {"
                "const get = id => document.getElementById(id);"
                "get('play').click(); get('restore').click();"
                "if (get('elapsed').textContent === '00:00' || get('play').getAttribute('aria-label') !== 'Start timer') return false;"
                "get('new').click(); document.querySelector('.picker button').click();"
                "get('body').querySelector('button.primary').click();"
                "return get('title').textContent === 'New strategy' && !!get('notes').querySelector('svg'); })()";
            [view evaluateJavaScript:finish completionHandler:^(id finalResult, NSError *finalError) {
                requireResult(finalResult, finalError, "timer / guide editing");
                puts("System WebKit passed startup, navigation, compact layout, timer and local editor");
                exit(0);
            }];
        });
    }];
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc != 2) return 2;
        NSURL *entry = [NSURL fileURLWithPath:[NSString stringWithUTF8String:argv[1]]];
        if (![entry.lastPathComponent isEqualToString:@"index.html"]) return 2;
        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
        WKWebViewConfiguration *config = [WKWebViewConfiguration new];
        config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
        NSRect frame = NSMakeRect(0, 0, 1200, 750);
        NSWindow *window = [[NSWindow alloc] initWithContentRect:frame styleMask:NSWindowStyleMaskTitled
            backing:NSBackingStoreBuffered defer:NO];
        WKWebView *view = [[WKWebView alloc] initWithFrame:frame configuration:config];
        LocalProbe *probe __attribute__((objc_precise_lifetime)) = [LocalProbe new];
        view.navigationDelegate = probe;
        window.contentView = view;
        [window orderFrontRegardless];
        [view loadFileURL:entry allowingReadAccessToURL:entry.URLByDeletingLastPathComponent];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 45 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            fprintf(stderr, "Timed out waiting for system WebKit\n");
            exit(1);
        });
        [NSApp run];
        return 1;
    }
}
