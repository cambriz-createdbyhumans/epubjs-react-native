import * as webViewJavaScriptFunctions from './utils/webViewInjectFunctions';

export default `
<!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>EPUB.js</title>
    <script id="jszip"></script>
    <script id="epubjs"></script>

    <style type="text/css">
      *::-webkit-scrollbar {
        display: none;
      }
      * {
        scrollbar-width: none;
      }

      body {
        margin: 0;
      }

      #viewer {
        height: 100vh;
        width: 100vw;
        overflow: hidden !important;
        display: flex;
        justify-content: center;
        align-items: center;
      }

      [ref="epubjs-mk-balloon"] {
        background: url("data:image/svg+xml;base64,PHN2ZyB2ZXJzaW9uPScxLjEnIHhtbG5zPSdodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZycgeG1sbnM6eGxpbms9J2h0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsnIHg9JzBweCcgeT0nMHB4JyB2aWV3Qm94PScwIDAgNzUgNzUnPjxnIGZpbGw9JyNCREJEQkQnIGlkPSdidWJibGUnPjxwYXRoIGNsYXNzPSdzdDAnIGQ9J00zNy41LDkuNEMxOS42LDkuNCw1LDIwLjUsNSwzNC4zYzAsNS45LDIuNywxMS4zLDcuMSwxNS42TDkuNiw2NS42bDE5LTcuM2MyLjgsMC42LDUuOCwwLjksOC45LDAuOSBDNTUuNSw1OS4yLDcwLDQ4LjEsNzAsMzQuM0M3MCwyMC41LDU1LjQsOS40LDM3LjUsOS40eicvPjwvZz48L3N2Zz4=") no-repeat;
        width: 20px;
        height: 20px;
        cursor: pointer;
        margin-left: 0;
      }

      [ref="epubjs-mk-heart"] {
        background: url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABQAAAAUCAYAAACNiR0NAAAACXBIWXMAAAsTAAALEwEAmpwYAAACOUlEQVR4nLWUTWgTURDH14Oe9JiPNqFNujvvzdsm3bdvPxKMFUEPag/iwdaD3j1JDymlCMXiqUeRHvWgFRQUxKPirUU8eFARvCnUj7QXP7DiJtk8easJjRjzIQ784bEz82Pe7MzTtP9tpmnu8UbNpOM4uzvFKF+3GM1BHHIAbwjA7xyY5AaGPuCarZtHmzGcsGM+YevKp2JUrAN4XeW2wSxKMy6wrSkKtbsiJZ96SfnAGZbl8bG6DawhdLwqAK9xYI25XLaufCrmjkjJKQpVF3DLzrDRFtAHXJ9hUNsoxOTH8hn5afGcrBRjkR66w3I/0GoJaPWRO9T63tRGISanmVHzgK1FMBvGmSr/iZeUn5fL8svlRbl5aKQt6bGXjPQ7bKefA5MOIahZOpsuAQmUY3t1pWNSN5WABtwwT2kW4Mki0OqgoMov+YA1rrMTmk3IhCr3hd/5St303EtEV54Yw5xq4y4PcHOFt/etH12xRqQHWFGsn/MFuHAQaPCmGO8b9roQl5OEBpaB862xoZTuc4F+uJDLhv0CF/LZ0DPoe9M097YNNwd2hAMLb9rpnmGrdlr1LrQJO/zH9bMMnBWA4X0n1RV2T6TU6oUc2Pm/vQ0aN/CSAKzfFp0rvWWnI5gNbEnrxWwD59UOL+UzjXc7ftTbYlxezGca0X4Dm+sJ1jQO7LgA/Hoa9eCln5Cv/IQ8i3ogAL+pZdAGMYcQdAGfHSAkmCQkUOc8pXQgWNPUgysAl5XU+Z9gg9gPaBjV+CGbZVoAAAAASUVORK5CYII=") no-repeat;
        width: 20px;
        height: 20px;
        cursor: pointer;
        margin-left: 0;
      }
    </style>
  </head>

  <body oncopy='return false' oncut='return false'>
    <div id="viewer"></div>

    <script>
      let book;
      let rendition;

      const type = window.type;
      const file = window.book;
      const theme = window.theme;
      const initialLocations = window.locations;
      const enableSelection = window.enable_selection;
      const contentInserts = window.content_inserts;
      const runtimeContentInserts = Array.isArray(contentInserts) ? [...contentInserts] : [];
      const cbhNodeUpdates = window.cbh_node_updates;
      const bottomSpacerHeight = window.bottom_spacer_height;
      const readingAnchorRatio = window.reading_anchor_ratio;
      const contentRendererRegistry = new Map();
      const cbhNodeRendererRegistry = new Map();
      const sendDebugLog = (message, data) => {
          try {
              const payload = { type: 'cbhDebugLog', message, data };
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                  window.ReactNativeWebView.postMessage(JSON.stringify(payload));
              }
          } catch (error) {
          }
      };
      let runtimeCbhUpdates = typeof cbhNodeUpdates === 'string' ? cbhNodeUpdates : null;
      const parseCbhNodeUpdates = updates => {
          if (typeof updates !== 'string') {
              return null;
          }
          try {
              return new Function('return (' + updates + ');')();
          } catch (error) {
              sendDebugLog('failed to parse cbh updates', { error: error?.message });
              return null;
          }
      };
      let runtimeCbhNodeHandler = parseCbhNodeUpdates(runtimeCbhUpdates);
      window.__contentInsertBridge = message => {
        try {
          const parsed = typeof message === 'string' ? JSON.parse(message) : message;
          if (parsed?.type === 'contentInsertSync' && Array.isArray(parsed.inserts)) {
            runtimeContentInserts.length = 0;
            parsed.inserts.forEach(insert => runtimeContentInserts.push(insert));
            contentRendererRegistry.forEach(renderer => renderer(runtimeContentInserts, true));
          }
        } catch (error) {
          console.log('Failed to handle content insert message', error);
        }
      };
      window.__cbhNodeUpdatesBridge = message => {
        try {
          const parsed = typeof message === 'string' ? JSON.parse(message) : message;
          if (parsed?.type === 'cbhNodeUpdatesSync' && parsed?.updates) {
            runtimeCbhUpdates = parsed.updates;
            runtimeCbhNodeHandler = parseCbhNodeUpdates(runtimeCbhUpdates);
            if (!runtimeCbhNodeHandler) {
              return;
            }
            cbhNodeRendererRegistry.forEach(renderer => renderer());
          }
        } catch (error) {
          sendDebugLog('failed to handle cbh updates message', { error: error?.message });
        }
      };

      if (!file) {
        alert('Failed load book');
      }

      var openAs;
      // Opened below instead of through ePub(file), whose open failure only emits openFailed and leaves book.ready pending forever
      if (type === 'epub') {
        book = ePub({ openAs: 'epub' });
        openAs = 'epub';
      } else if (type === 'opf') {
        book = ePub({ openAs: 'opf' });
        openAs = 'opf';
      } else if (type === 'binary') {
        book = ePub({ openAs: 'binary' });
        openAs = 'binary';
      } else if (type === 'base64') {
        book = ePub({ encoding: "base64" });
      } else {
        alert('Missing file type');
      }

      // Expose the epub.js Book on window so externally-injected scripts
      // (e.g. CHAPTER_PROGRESS_SCRIPT) can access it. The lexical 'book'
      // declared with let above is otherwise invisible across script
      // boundaries.
      window.__cbhBook = book;

      rendition = book.renderTo("viewer", {
        width: "100%",
        height: "100%",
        manager: "default",
        flow: "auto",
        snap: undefined,
        spread: undefined,
        fullsize: undefined,
        allowPopups: allowPopups,
        allowScriptedContent: allowScriptedContent,
        anchorRatio: readingAnchorRatio
      });

      // Expose the rendition too, so externally-injected scripts can reach the
      // scrolling stage container for pixel-accurate progress measurement.
      window.__cbhRendition = rendition;
      rendition.hooks.content.register(function (contents) {
        injectCustomStyles(contents);
        initializeCbhNodes(contents);
        insertChapterSummary(contents);
        attachSelectionListeners(contents);
      });
     const reactNativeWebview = window.ReactNativeWebView !== undefined && window.ReactNativeWebView!== null ? window.ReactNativeWebView: window;
      reactNativeWebview.postMessage(JSON.stringify({ type: "onStarted" }));

      if (file) {
        book.open(file, openAs).catch(function (error) {
          reactNativeWebview.postMessage(JSON.stringify({
            type: "onOpenFailed",
            reason: describeDisplayError(error)
          }));
        });
      }

      function flatten(chapters) {
        return [].concat.apply([], chapters.map((chapter) => [].concat.apply([chapter], flatten(chapter.subitems))));
      }

      function getCfiFromHref(book, href) {
        const [_, id] = href.split('#')
        let section = book.spine.get(href.split('/')[1]) || book.spine.get(href) || book.spine.get(href.split('/').slice(1).join('/'))

        const el = (id ? section.document.getElementById(id) : section.document.body)
        return section.cfiFromElement(el)
      }

      function getChapter(location) {
          const locationHref = location.start.href

          let match = flatten(book.navigation.toc)
              .filter((chapter) => {
                  return book.canonical(chapter.href).includes(locationHref)
              }, null)
              .reduce((result, chapter) => {
                  const locationAfterChapter = ePub.CFI.prototype.compare(location.start.cfi, getCfiFromHref(book, chapter.href)) > 0
                  return locationAfterChapter ? chapter : result
              }, null);

          return match;
      };

      const emitContentInsertEvent = payload => {
          try {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                  window.ReactNativeWebView.postMessage(JSON.stringify(payload));
              } else {
                  console.log('[ContentInsertEvent]', payload);
              }
          } catch (error) {
              console.log('[ContentInsertEvent] failed to post message', error);
          }
      };

      function injectCustomStyles(contents) {
          try {
              if (!contents || !contents.document) {
                  return;
              }

              const doc = contents.document;
              const head = doc.head || doc.getElementsByTagName('head')[0];

              if (!head) {
                  return;
              }

              // Inject Google Fonts link
              const fontLink = doc.createElement('link');
              fontLink.href = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;700&family=Inter:wght@400;500;700&display=swap';
              fontLink.rel = 'stylesheet';
              head.appendChild(fontLink);

              // Inject custom styles
              const styleElement = doc.createElement('style');
              styleElement.textContent = \`
                  /* Base image styles - prevent overflow */
                  img {
                      max-width: 100% !important;
                      height: auto !important;
                      box-sizing: border-box !important;
                  }

                  /* Constrain floated elements to prevent overflow */
                  *[style*="float: right"],
                  *[style*="float:right"],
                  *[style*="float: left"],
                  *[style*="float:left"],
                  .figleft,
                  .figright {
                      max-width: 50% !important;
                  }

                  .figleft {
                      margin-right: 1em !important;
                  }

                  .figright {
                      margin-left: 1em !important;
                  }

                  .figcenter {
                      text-align: center !important;
                      margin-left: auto !important;
                      margin-right: auto !important;
                  }

                  .cbh-summary-pill .label {
                      font-family: "Inter", sans-serif;
                      color: #3C3C43;
                      font-size: 13px;
                      font-style: normal;
                      font-weight: 400;
                      line-height: normal;
                  }

                  .cbh-summary-pill .heading {
                      font-family: "Barlow", sans-serif;
                      color: #2B2B2B;
                      font-feature-settings: 'liga' off, 'clig' off;
                      font-size: 16px;
                      font-style: normal;
                      font-weight: 500;
                      line-height: 12px;
                  }

                  .cbh-summary-body p {
                    color: #2B2B2B !important; /* can probably remove !important once epub body styles are cleaned up */
                    font-family: Georgia;
                    font-size: 18px;
                    font-style: normal;
                    font-weight: 400;
                    line-height: 160%;
                  }

                  /* Prevent headings from overflowing at large font sizes */
                  h1, h2, h3, h4, h5, h6 {
                      overflow-wrap: break-word !important;
                      word-break: break-word !important;
                      -webkit-hyphens: auto !important;
                      hyphens: auto !important;
                  }

                  /* Base table styles */
                  table {
                      display: block;
                      width: 100%;
                      overflow-x: auto;
                      border-collapse: collapse;
                      margin: 1em 0;
                      -webkit-overflow-scrolling: touch;
                  }

                  table th,
                  table td {
                      padding: 8px 12px;
                      border: 1px solid;
                      text-align: left;
                      vertical-align: top;
                  }

                  table th {
                      font-weight: 600;
                  }
              \`;
              head.appendChild(styleElement);
          } catch (error) {
              console.log('Failed to inject custom styles', error);
          }
      }

      function insertChapterSummary(contents) {
          try {
              if (!contents || !contents.document) {
                  return;
              }

              const doc = contents.document;
              const sectionKey = contents?.index ?? contents?.href ?? Math.random().toString(36).slice(2);

              const interactiveSelectors = 'button, a[href], input, select, textarea, [role="button"], [data-content-insert-button], [data-interactive]';
              const isInteractiveTarget = el => {
                  if (!el) {
                      return false;
                  }
                  return Boolean(el.closest?.(interactiveSelectors));
              };

              const handlePointerDown = event => {
                  const target = event?.target;
                  if (!target) {
                      return;
                  }
                  if (isInteractiveTarget(target)) {
                      emitContentInsertEvent({ type: 'interactiveTap' });
                  }
              };

              doc.addEventListener('pointerdown', handlePointerDown, true);
              contents?.on?.('destroy', () => {
                  doc.removeEventListener('pointerdown', handlePointerDown, true);
              });

              const runInsertScript = (insert, wrapper) => {
                  if (!insert?.contentJavascript) {
                      return;
                  }
                  try {
                      const scriptRunner = new Function('wrapper', 'contents', 'emitEvent', insert.contentJavascript);
                      scriptRunner(wrapper, contents, emitContentInsertEvent);
                  } catch (error) {
                      console.log('[ContentInsertEvent] failed to execute insert script', error);
                  }
              };

              const renderContentInsert = insert => {
                  if (!insert || !insert.targetId || !insert.contentId || !insert.contentHtml || doc.querySelector('[data-epub-insert-id="' + insert.contentId + '"]')) {
                      return;
                  }

                  const target = doc.getElementById(insert.targetId);

                  if (!target || !target.parentNode) {
                      return;
                  }

                  if (insert.contentStyle) {
                      try {
                          const current = target.getAttribute('style') || '';
                          target.setAttribute('style', (current + ' ' + insert.contentStyle).trim());
                      } catch (error) {
                          console.log('[ContentInsertEvent] failed to apply target style', error);
                      }
                  }

                  const wrapper = doc.createElement('section');
                  wrapper.setAttribute('data-epub-insert', insert.targetId);
                  wrapper.setAttribute('data-epub-insert-id', insert.contentId);

                  const tempContainer = doc.createElement('div');
                  tempContainer.innerHTML = insert.contentHtml;
                  while (tempContainer.firstChild) {
                      const child = tempContainer.firstChild;
                      tempContainer.removeChild(child);
                      wrapper.appendChild(child);
                  }

                  target.parentNode.insertBefore(wrapper, target.nextSibling);
                  runInsertScript(insert, wrapper);
              };

              const syncContentInserts = inserts => {
                  const nextIds = new Set((inserts || []).map(item => item?.contentId).filter(Boolean));
                  const existingNodes = Array.from(doc.querySelectorAll('[data-epub-insert-id]'));
                  existingNodes.forEach(node => {
                      const nodeId = node.getAttribute('data-epub-insert-id');
                      if (nodeId && !nextIds.has(nodeId) && node.parentNode) {
                          node.parentNode.removeChild(node);
                      }
                  });
                  inserts?.forEach(renderContentInsert);
              };

              const renderer = (inserts, replace = false) => {
                  if (replace) {
                      syncContentInserts(inserts);
                      return;
                  }
                  inserts?.forEach(renderContentInsert);
              };

              contentRendererRegistry.set(sectionKey, renderer);
              renderer(runtimeContentInserts, true);

              // Insert bottom spacer if configured
              if (bottomSpacerHeight > 0) {
                  const existingSpacer = doc.body.querySelector('[data-epub-bottom-spacer]');
                  if (!existingSpacer) {
                      const spacer = doc.createElement('div');
                      spacer.setAttribute('data-epub-bottom-spacer', 'true');
                      spacer.setAttribute('aria-hidden', 'true');
                      spacer.style.cssText = 'display:block;width:100%;pointer-events:none;background:transparent;height:' + bottomSpacerHeight + 'px';
                      doc.body.appendChild(spacer);
                  }
              }

              if (typeof contents.on === 'function') {
                  contents.on('destroy', () => {
                      contentRendererRegistry.delete(sectionKey);
                  });
              }
          } catch (error) {
              console.log('Failed to insert summary section', error);
          }
      }

      function initializeCbhNodes(contents) {
          try {
              const href =
                  contents?.href ||
                  contents?.document?.baseURI ||
                  contents?.document?.location?.href;
              const key = contents?.index ?? href;
              const initPayload = {
                  href,
                  key,
                  hasDocument: !!contents?.document,
              };
              if (!contents || !contents.document) {
                  return;
              }

              if (!href || href.startsWith('about:')) {
                  return;
              }

              const doc = contents.document;
              const sectionKey = contents?.index ?? contents?.href ?? Math.random().toString(36).slice(2);

              const delegatedButtonHandler = (event) => {
                  try {
                      const target = event.target && event.target.closest && event.target.closest('[cbh-node-button]');
                      if (!target) {
                          return;
                      }
                      const chapterId = target.getAttribute('data-chapter-id');
                      const nodeType = target.getAttribute('data-node-type');

                      emitContentInsertEvent({ type: 'cbhNodeButton', chapterId, nodeType });
                  } catch (error) {
                      sendDebugLog('failed delegated button handler', { error: error?.message });
                  }
              };

              doc.addEventListener('click', delegatedButtonHandler);

              const renderNodes = () => {
                  const nodes = Array.from(doc.querySelectorAll('[data-cbh-node]'));
                  if (!runtimeCbhNodeHandler || !nodes.length) {
                      return;
                  }
                  nodes.forEach(node => {
                      try {
                          const nodeType = node.getAttribute('data-node-type');
                          const chapterId = node.getAttribute('data-chapter-id');
                          const response = runtimeCbhNodeHandler(node);
                          if (!response) {
                              return;
                          }

                          if (response.style) {
                              node.setAttribute('style', response.style);
                          }

                          if (typeof response.innerHTML === 'string') {
                              node.innerHTML = response.innerHTML;
                          }
                      } catch (error) {
                          sendDebugLog('failed to update node', { error: error?.message });
                      }
                  });
              };

              cbhNodeRendererRegistry.set(sectionKey, renderNodes);
              renderNodes();

              if (typeof contents.on === 'function') {
                  contents.on('destroy', () => {
                      cbhNodeRendererRegistry.delete(sectionKey);
                      doc.removeEventListener('click', delegatedButtonHandler);
                  });
              }
          } catch (error) {
              sendDebugLog('Failed to initialize cbh nodes', error);
          }
      }


      function captureSelectionBounds(win, doc) {
        try {
          var sel = win.getSelection();
          if (sel && sel.rangeCount > 0) {
            var range = sel.getRangeAt(0);
            var rects = range.getClientRects();
            if (rects && rects.length > 0) {
              var iframeTop = 0, iframeLeft = 0;
              var frame = doc.defaultView.frameElement;
              if (frame) {
                var frameRect = frame.getBoundingClientRect();
                iframeTop = frameRect.top;
                iframeLeft = frameRect.left;
              }
              var top = rects[0].top + iframeTop;
              var left = rects[0].left + iframeLeft;
              var bottom = rects[0].bottom + iframeTop;
              var right = rects[0].right + iframeLeft;
              for (var i = 1; i < rects.length; i++) {
                var t = rects[i].top + iframeTop, l = rects[i].left + iframeLeft;
                var b = rects[i].bottom + iframeTop, r = rects[i].right + iframeLeft;
                if (t < top) top = t;
                if (l < left) left = l;
                if (b > bottom) bottom = b;
                if (r > right) right = r;
              }
              return { top: top, left: left, bottom: bottom, right: right };
            }
          }
        } catch (e) {}
        return null;
      }

      // Selection lifecycle state shared by attachSelectionListeners and the
      // rendition.on("selected") handler below.
      //
      // epubjs fires "selected" whenever its internal selectionchange debounce
      // stabilizes — which happens when the user pauses their finger, not
      // only when they release. To avoid showing selection-anchored UI
      // mid-gesture, we gate the emission on actual touch events: if the
      // finger is still down when "selected" resolves, stash the payload and
      // flush on touchend.
      var _hasCommittedSelection = false;
      var _lastEmittedCfi = null;
      var _pointerDown = false;
      var _pendingReadyPayload = null;
      var _pendingReadyFallbackTimeout;
      var PENDING_READY_FALLBACK_MS = 400;

      // Scroll lifecycle: a single flag + debounced timeout turn the raw
      // scroll firehose into an onScrollStarted / onScrollEnded edge pair.
      var _isScrolling = false;
      var _scrollEndTimeout;

      function onScrollTick() {
        if (!_isScrolling) {
          _isScrolling = true;
          reactNativeWebview.postMessage(JSON.stringify({ type: 'onScrollStarted' }));
        }
        clearTimeout(_scrollEndTimeout);
        _scrollEndTimeout = setTimeout(function () {
          _isScrolling = false;
          reactNativeWebview.postMessage(JSON.stringify({ type: 'onScrollEnded' }));
        }, 150);
      }

      function flushPendingReady() {
        clearTimeout(_pendingReadyFallbackTimeout);
        if (!_pendingReadyPayload) return;
        var p = _pendingReadyPayload;
        _pendingReadyPayload = null;
        _hasCommittedSelection = true;
        _lastEmittedCfi = p.cfiRange;
        reactNativeWebview.postMessage(JSON.stringify({
          type: 'onSelectionReady',
          cfiRange: p.cfiRange,
          text: p.text,
          html: p.html,
          selectionBounds: p.selectionBounds,
        }));
      }

      function attachSelectionListeners(contents) {
        var doc = contents && contents.document;
        var win = contents && contents.window;
        if (!doc || !win) return;

        var _deselectedTimeout;

        function onSelectionChange() {
          clearTimeout(_deselectedTimeout);

          var sel = win.getSelection();
          var hasSelection = Boolean(sel && sel.rangeCount > 0 && sel.toString().length > 0);

          if (hasSelection) {
            clearTimeout(_pendingReadyFallbackTimeout);
            // If a committed selection is now mutating, the user is adjusting
            // (e.g. dragging a handle). Tell the consumer to hide selection UI.
            // Fresh drags don't emit pending — no committed selection yet.
            if (_hasCommittedSelection) {
              _hasCommittedSelection = false;
              _lastEmittedCfi = null;
              reactNativeWebview.postMessage(JSON.stringify({ type: 'onSelectionPending' }));
            }
          } else {
            _deselectedTimeout = setTimeout(function () {
              var sel2 = win.getSelection();
              if (!sel2 || sel2.rangeCount === 0 || sel2.toString().length === 0) {
                _hasCommittedSelection = false;
                _lastEmittedCfi = null;
                _pendingReadyPayload = null;
                reactNativeWebview.postMessage(JSON.stringify({ type: 'onDeselected' }));
              }
            }, 150);
          }
        }

        function onTouchStart() { _pointerDown = true; }
        function onTouchEnd() { _pointerDown = false; flushPendingReady(); }
        function onTouchCancel() { _pointerDown = false; _pendingReadyPayload = null; }

        doc.addEventListener('selectionchange', onSelectionChange);
        doc.addEventListener('touchstart', onTouchStart, true);
        doc.addEventListener('touchend', onTouchEnd, true);
        doc.addEventListener('touchcancel', onTouchCancel, true);
        // Pointer events as a fallback for non-touch inputs (rare in our app
        // but cheap to support and harmless alongside the touch listeners).
        doc.addEventListener('pointerdown', onTouchStart, true);
        doc.addEventListener('pointerup', onTouchEnd, true);
        doc.addEventListener('pointercancel', onTouchCancel, true);

        if (typeof contents.on === 'function') {
          contents.on('destroy', function () {
            doc.removeEventListener('selectionchange', onSelectionChange);
            doc.removeEventListener('touchstart', onTouchStart, true);
            doc.removeEventListener('touchend', onTouchEnd, true);
            doc.removeEventListener('touchcancel', onTouchCancel, true);
            doc.removeEventListener('pointerdown', onTouchStart, true);
            doc.removeEventListener('pointerup', onTouchEnd, true);
            doc.removeEventListener('pointercancel', onTouchCancel, true);
            clearTimeout(_deselectedTimeout);
          });
        }
      }

      // Outer-document scroll listener (capture-phase catches scroll from
      // same-origin descendants, which is where epubjs-continuous actually
      // scrolls — verified via instrumentation).
      document.addEventListener('scroll', onScrollTick, { capture: true, passive: true });

      const makeRangeCfi = (a, b) => {
        const CFI = new ePub.CFI()
        const start = CFI.parse(a), end = CFI.parse(b)
        const cfi = {
            range: true,
            base: start.base,
            path: {
                steps: [],
                terminal: null
            },
            start: start.path,
            end: end.path
        }
        const len = cfi.start.steps.length
        for (let i = 0; i < len; i++) {
          if (CFI.equalStep(cfi.start.steps[i], cfi.end.steps[i])) {
              if (i == len - 1) {
                  // Last step is equal, check terminals
                  if (cfi.start.terminal === cfi.end.terminal) {
                      // CFI's are equal
                      cfi.path.steps.push(cfi.start.steps[i])
                      // Not a range
                      cfi.range = false
                  }
              } else cfi.path.steps.push(cfi.start.steps[i])
          } else break
        }
        cfi.start.steps = cfi.start.steps.slice(cfi.path.steps.length)
        cfi.end.steps = cfi.end.steps.slice(cfi.path.steps.length)

        return 'epubcfi(' + CFI.segmentString(cfi.base)
            + '!' + CFI.segmentString(cfi.path)
            + ',' + CFI.segmentString(cfi.start)
            + ',' + CFI.segmentString(cfi.end)
            + ')'
      }

      if (!enableSelection) {
        rendition.themes.default({
          'body': {
            '-webkit-touch-callout': 'none', /* iOS Safari */
            '-webkit-user-select': 'none', /* Safari */
            '-khtml-user-select': 'none', /* Konqueror HTML */
            '-moz-user-select': 'none', /* Firefox */
            '-ms-user-select': 'none', /* Internet Explorer/Edge */
            'user-select': 'none'
          }
        });
      }

      // A goToLocation during the first display() resolves it before any view exists, leaving currentLocation empty
      function readCurrentLocation() {
        try {
          var location = rendition.currentLocation();
          return location && location.start && location.start.cfi ? location : null;
        } catch (error) {
          return null;
        }
      }

      var MAX_DISPLAY_ERROR_REASON_LENGTH = 200;

      // epub.js rejects section loads with plain objects ({ message, status }) or an XHR ProgressEvent, not Errors
      function describeDisplayError(error) {
        var reason;
        if (!error) {
          reason = "unknown";
        } else if (error.message) {
          reason = typeof error.status === "number" ? error.status + ": " + String(error.message) : String(error.message);
        } else if (error.type) {
          reason = "network " + String(error.type);
        } else {
          reason = String(error);
        }
        // An HTTP rejection carries the whole responseText (often an HTML error page) as its message
        return reason.length > MAX_DISPLAY_ERROR_REASON_LENGTH ? reason.slice(0, MAX_DISPLAY_ERROR_REASON_LENGTH) : reason;
      }

      function progressFromLocation(location) {
        if (!location) return 0;
        try {
          return book.locations.percentageFromCfi(location.start.cfi);
        } catch (error) {
          return 0;
        }
      }

      book.ready
        .then(function () {
          if (initialLocations) {
            return book.locations.load(initialLocations);
          }

          book.locations.generate(1600).then(function () {
            var currentLocation = readCurrentLocation();
            reactNativeWebview.postMessage(JSON.stringify({
              type: "onLocationsReady",
              epubKey: book.key(),
              locations: book.locations.save(),
              totalLocations: book.locations.total,
              currentLocation: currentLocation,
              progress: progressFromLocation(currentLocation),
            }));
          });
        })
        .then(function () {
          var isFirstDisplaySettled = false;

          function settleFirstDisplay() {
            if (isFirstDisplaySettled) return false;
            isFirstDisplaySettled = true;
            rendition.off("displayerror", onFirstDisplayError);
            return true;
          }

          function postFirstDisplayError(error) {
            if (!settleFirstDisplay()) return;
            reactNativeWebview.postMessage(JSON.stringify({
              type: "onDisplayError",
              reason: describeDisplayError(error)
            }));
          }

          // A section that fails to load emits displayerror but never settles display()
          function onFirstDisplayError(error) {
            postFirstDisplayError(error);
          }

          rendition.on("displayerror", onFirstDisplayError);
          var displayed = rendition.display();

          displayed.then(function () {
            if (!settleFirstDisplay()) return;
            var currentLocation = readCurrentLocation();

            reactNativeWebview.postMessage(JSON.stringify({
              type: "onReady",
              totalLocations: book.locations.total,
              currentLocation: currentLocation,
              progress: progressFromLocation(currentLocation),
            }));
          }).catch(postFirstDisplayError);

          book
          .coverUrl()
          .then(async (url) => {
            var reader = new FileReader();
            reader.onload = (res) => {
              reactNativeWebview.postMessage(
                JSON.stringify({
                  type: "meta",
                  metadata: {
                    cover: reader.result,
                    author: book.package.metadata.creator,
                    title: book.package.metadata.title,
                    description: book.package.metadata.description,
                    language: book.package.metadata.language,
                    publisher: book.package.metadata.publisher,
                    rights: book.package.metadata.rights,
                  },
                })
              );
            };
            reader.readAsDataURL(await fetch(url).then((res) => res.blob()));
          })
          .catch(() => {
            reactNativeWebview.postMessage(
              JSON.stringify({
                type: "meta",
                metadata: {
                  cover: undefined,
                  author: book.package.metadata.creator,
                  title: book.package.metadata.title,
                  description: book.package.metadata.description,
                  language: book.package.metadata.language,
                  publisher: book.package.metadata.publisher,
                  rights: book.package.metadata.rights,
                },
              })
            );
          });

          book.loaded.navigation.then(function (item) {
            reactNativeWebview.postMessage(JSON.stringify({
              type: 'onNavigationLoaded',
              toc: item.toc,
              landmarks: item.landmarks,
              navPath: (book.packaging && book.packaging.navPath) || null
            }));
          });
        })
        .catch(function (err) {
          reactNativeWebview.postMessage(JSON.stringify({
          type: "onDisplayError",
          reason: String(err)
        }));
      });

      rendition.themes.register({ theme: theme });
      rendition.themes.select('theme');

      rendition.on("relocated", function (location) {
        var percent = book.locations.percentageFromCfi(location.start.cfi);
        var percentage = Math.floor(percent * 100);
        var chapter = getChapter(location);

        reactNativeWebview.postMessage(JSON.stringify({
          type: "onLocationChange",
          totalLocations: book.locations.total,
          currentLocation: location,
          progress: percentage,
          currentSection: chapter,
        }));

        if (location.atStart) {
          reactNativeWebview.postMessage(JSON.stringify({
            type: "onBeginning",
          }));
        }

        if (location.atEnd) {
          reactNativeWebview.postMessage(JSON.stringify({
            type: "onFinish",
          }));
        }
      });

      rendition.on("orientationchange", function (orientation) {
        reactNativeWebview.postMessage(JSON.stringify({
          type: 'onOrientationChange',
          orientation: orientation
        }));
      });

      rendition.on("rendered", function (section, view) {
        reactNativeWebview.postMessage(JSON.stringify({
          type: 'onRendered',
          // The Section object links back to the book, so posting it whole throws on a circular JSON.stringify
          section: {
            index: section.index,
            href: section.href,
            idref: section.idref,
            cfiBase: section.cfiBase,
            linear: section.linear,
          },
          currentSection: book.navigation.get(section.href) || null,
        }));
      });

      rendition.on("layout", function (layout) {
        reactNativeWebview.postMessage(JSON.stringify({
          type: 'onLayout',
          layout: layout,
        }));
      });

      rendition.on("selected", function (cfiRange, contents) {
        // epubjs fires "selected" whenever its internal selection debounce
        // stabilizes — which happens when the user pauses mid-drag as well
        // as when they release. We gate the emission on actual touch state:
        // if the finger is down, stash the payload; touchend flushes it.
        var selectionBounds = captureSelectionBounds(contents.window, contents.document);

        book.getRange(cfiRange).then(function (range) {
          if (!range) return;
          var payload = {
            cfiRange: cfiRange,
            text: range.toString(),
            html: new XMLSerializer().serializeToString(range.cloneContents()),
            selectionBounds: selectionBounds,
          };
          if (_pointerDown) {
            // Finger still down — wait for touchend to flush. Overwrite any
            // earlier pending payload; we only care about the latest.
            _pendingReadyPayload = payload;
            // iOS withholds touchend from a touch that starts on a selection handle: https://github.com/WebKit/WebKit/commit/6ada1137f92bbf920f4c657cdb44251f3ea5aa41
            clearTimeout(_pendingReadyFallbackTimeout);
            _pendingReadyFallbackTimeout = setTimeout(flushPendingReady, PENDING_READY_FALLBACK_MS);
            return;
          }
          // Finger is up — emit immediately.
          _pendingReadyPayload = payload;
          flushPendingReady();
        });
      });

      rendition.on("markClicked", function (cfiRange, contents) {
        const annotations = Object.values(rendition.annotations._annotations);
        const annotation = annotations.find(item => item.cfiRange === cfiRange);

        if (annotation) {
          // Suppress the sibling single-tap (which toggles chrome like the
          // header). Same mechanism used for embedded interactive elements.
          reactNativeWebview.postMessage(JSON.stringify({ type: 'interactiveTap' }));
          reactNativeWebview.postMessage(JSON.stringify({
            type: 'onPressAnnotation',
            annotation: ${webViewJavaScriptFunctions.mapObjectToAnnotation('annotation')}
          }));
        }
      });

      rendition.on("resized", function (layout) {
        reactNativeWebview.postMessage(JSON.stringify({
          type: 'onResized',
          layout: layout,
        }));
      });
    </script>
  </body>
</html>
`;
