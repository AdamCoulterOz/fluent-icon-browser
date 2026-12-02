const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
    getPanelSwipeAxis,
    shouldDismissIconPanelFromSwipe,
} = require("../script.js");

function swipe(overrides = {}) {
    return {
        axis: "vertical",
        deltaX: 0,
        deltaY: 72,
        velocityY: 0,
        ...overrides,
    };
}

assert.equal(getPanelSwipeAxis(null, 3.999, 0), null, "movement below 4px does not lock an axis");
assert.equal(getPanelSwipeAxis(null, 4, 0), "horizontal");
assert.equal(getPanelSwipeAxis(null, 0, 4), "vertical");
assert.equal(
    getPanelSwipeAxis(null, 4, 4),
    "horizontal",
    "equal movement locks horizontally because vertical movement must be strictly greater"
);
assert.equal(
    getPanelSwipeAxis("vertical", 12, 0),
    "vertical",
    "once locked, the gesture axis does not change"
);

assert.equal(shouldDismissIconPanelFromSwipe(swipe()), true);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ axis: "horizontal" })),
    false,
    "only a vertical-owned gesture can dismiss"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ axis: null })),
    false,
    "an unclassified gesture cannot dismiss"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaX: 20, deltaY: 22 })),
    false,
    "the downward axis must strictly dominate horizontal movement by 1.1"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaX: 20, deltaY: 22.001 })),
    false,
    "dominant movement still needs a distance or velocity gate"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaX: 20, deltaY: 72 })),
    true,
    "a long downward drag dismisses regardless of velocity"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaY: 71.999, velocityY: 0 })),
    false,
    "the long-distance threshold is inclusive at 72px"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaY: 72, velocityY: -1 })),
    true,
    "72px dismisses even when the measured end velocity is not positive"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaY: 23.999, velocityY: 1 })),
    false,
    "the fast-swipe distance threshold is inclusive at 24px"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaY: 24, velocityY: 0.4999 })),
    false,
    "the fast-swipe velocity threshold is inclusive at 0.5px/ms"
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaY: 24, velocityY: 0.5 })),
    true
);
assert.equal(
    shouldDismissIconPanelFromSwipe(swipe({ deltaY: -72, velocityY: -1 })),
    false,
    "upward movement cannot dismiss"
);

const scriptSource = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
const swipeHandlers = scriptSource.match(
    /panelContent\.addEventListener\(\n\s*"touchmove",([\s\S]*?)\n\s*\{ passive: false \}\n\s*\);([\s\S]*?)panelContent\.addEventListener\(\n\s*"touchend",([\s\S]*?)\n\s*\{ passive: true \}\n\s*\);/
);

assert.ok(swipeHandlers, "the panel swipe move/end handlers should remain identifiable");
assert.ok(
    swipeHandlers[1].indexOf("event.preventDefault()") <
        swipeHandlers[1].indexOf("gesture.axis = getPanelSwipeAxis"),
    "the non-passive touchmove path prevents default before gesture classification"
);
assert.match(swipeHandlers[3], /this\.dismissPanelFromSwipe\(\)/);
const dismissPanelFromSwipeSource = scriptSource.match(
    /dismissPanelFromSwipe\(\) \{([\s\S]*?)\n    \}\n\n    isPanelMetaDetailsOpen/
);

assert.ok(dismissPanelFromSwipeSource, "the swipe dismissal method should remain identifiable");
assert.doesNotMatch(
    `${shouldDismissIconPanelFromSwipe}\n${swipeHandlers[3]}\n${dismissPanelFromSwipeSource[1]}`,
    /(?:openModal\s*\(|\.click\s*\(|dispatchEvent\s*\()/,
    "swipe classification, touchend, and dismissal do not invoke card activation"
);
assert.match(
    dismissPanelFromSwipeSource[1],
    /setTimeout\(\(\) => \{\n\s*this\.closeIconPanel\(\);\n\s*\}, 180\)/,
    "accepted swipes close the panel after the existing 180ms dismissal animation"
);

console.log("panel_swipe_dismissal.test.js: ok");
