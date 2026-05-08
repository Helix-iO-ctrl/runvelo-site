(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ============================================================
  // Nav scroll state — adds hairline border once the page scrolls
  // ============================================================
  const nav = document.getElementById('nav');
  if (nav) {
    const onScroll = () => {
      if (window.scrollY > 8) nav.classList.add('nav--scrolled');
      else nav.classList.remove('nav--scrolled');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ============================================================
  // Fade-in motion (skipped when prefers-reduced-motion)
  // ============================================================
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const fadeEls = document.querySelectorAll('.fade-in');
    if (fadeEls.length) {
      const obs = new IntersectionObserver((entries, o) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            o.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
      fadeEls.forEach((el) => obs.observe(el));
    }
  } else {
    document.querySelectorAll('.fade-in').forEach((el) => el.classList.add('is-visible'));
  }

  // ============================================================
  // Video modal — opened by [data-open-video], closed by ESC,
  // outside click, or [data-close-video]. Locks body scroll and
  // traps focus while open. Loads/unloads iframe on toggle so
  // the video actually stops when closed.
  // ============================================================
  const modal = document.getElementById('video-modal');
  if (modal) {
    const panel = modal.querySelector('.modal__panel');
    const iframe = document.getElementById('video-iframe');
    const closeBtn = modal.querySelector('[data-close-video]');
    const VIDEO_SRC = 'velo-video-linkedin-nosite.html';
    let lastFocus = null;

    const openModal = () => {
      lastFocus = document.activeElement;
      modal.removeAttribute('hidden');
      modal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      iframe.setAttribute('src', VIDEO_SRC);
      // Defer focus until after the panel is rendered
      window.setTimeout(() => closeBtn.focus(), 30);
    };

    const closeModal = () => {
      modal.classList.remove('is-open');
      modal.setAttribute('hidden', '');
      document.body.style.overflow = '';
      iframe.setAttribute('src', '');
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus();
      }
    };

    document.querySelectorAll('[data-open-video]').forEach((btn) => {
      btn.addEventListener('click', (e) => { e.preventDefault(); openModal(); });
    });
    closeBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === 'Tab') {
        // Focus trap — only the close button and the iframe can hold focus
        const focusables = [closeBtn, iframe].filter(Boolean);
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  // ============================================================
  // Newsletter signup — wired up wherever a [data-newsletter] form
  // appears (homepage section, quiz DIY result, etc.).
  //   Submit flow:
  //     1. Validate email.
  //     2. If data-endpoint is set → POST { email, source } as JSON.
  //     3. Else fall back to mailto so signups still reach Hayden
  //        until the newsletter automation is live.
  //     4. Replace form with success message either way.
  // TODO[cowork]: set data-endpoint="https://..." on each [data-newsletter]
  //   form once the newsletter automation backend is provisioned.
  // ============================================================
  function attachNewsletterHandler(form) {
    if (!form || form.dataset.bound === '1') return;
    form.dataset.bound = '1';
    const input = form.querySelector('input[type=email]');
    const submitBtn = form.querySelector('button[type=submit]');
    if (!input || !submitBtn) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (input.value || '').trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        input.focus();
        input.setAttribute('aria-invalid', 'true');
        return;
      }
      input.removeAttribute('aria-invalid');
      submitBtn.disabled = true;

      const endpoint = form.getAttribute('data-endpoint') || '';
      const source = form.getAttribute('data-source') || 'site';
      let posted = false;
      if (endpoint) {
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email, source: source }),
          });
          posted = !!(res && res.ok);
        } catch (_) {
          posted = false;
        }
      }
      if (!posted) {
        const mailto =
          'mailto:hayden.barnes044@gmail.com' +
          '?subject=' + encodeURIComponent('Velo newsletter signup') +
          '&body=' + encodeURIComponent('Sign me up: ' + email + '\n\n(Source: ' + source + ')');
        window.location.href = mailto;
      }

      const note = form.parentElement && form.parentElement.querySelector('.newsletter-form__note');
      const success = document.createElement('div');
      success.className = 'newsletter-form__success';
      success.setAttribute('role', 'status');
      success.innerHTML =
        '<strong>You\'re in.</strong> First issue lands in your inbox within 30 days.';
      form.replaceWith(success);
      if (note) note.remove();
    });
  }

  function bindNewsletterForms(root) {
    (root || document).querySelectorAll('[data-newsletter]').forEach(attachNewsletterHandler);
  }

  bindNewsletterForms(document);

  // ============================================================
  // Quiz — state machine driven by the URL hash so refresh
  // preserves prior answers.
  //   Hash forms:
  //     ""           or  "#q1"        → Q1
  //     "#q2-A"                       → Q2 with Q1=A
  //     "#q3-AB"                      → Q3 with Q1=A, Q2=B
  //     "#result-ABC"                 → result page
  // ============================================================
  const quizCard = document.getElementById('quiz-card');
  if (quizCard) initQuiz(quizCard);

  function initQuiz(root) {
    const QUESTIONS = [
      {
        id: 'who',
        text: 'What brings you here?',
        options: [
          { id: 'A', text: 'I run a small business or lead a small team' },
          { id: 'B', text: 'I lead a department or organization and want AI working inside it' },
          { id: 'C', text: "I'm looking for fractional or advisory AI help" },
          { id: 'D', text: "I'm evaluating Hayden — hiring, partnering, or curious" },
        ],
      },
      {
        id: 'blocker',
        text: "What's the biggest blocker right now?",
        options: [
          { id: 'A', text: "We don't know where AI even fits in our actual work" },
          { id: 'B', text: "We've tried tools, nothing sticks, the team is back to old habits" },
          { id: 'C', text: 'We need someone who builds, not just advises' },
          { id: 'D', text: 'We need clarity — a roadmap, not more demos' },
        ],
      },
      {
        id: 'outcome',
        text: 'What outcome would make this worth doing?',
        options: [
          { id: 'A', text: 'Hours back every week — boring stuff that should already be automated' },
          { id: 'B', text: 'A working system the team actually operates inside' },
          { id: 'C', text: 'A trained team that uses AI without being prompted' },
          { id: 'D', text: 'Strategic clarity — knowing what to do, what not to do, and in what order' },
        ],
      },
    ];

    const CAL_BASE = 'https://cal.com/veloai/30min';
    const CHECK_SVG =
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.5L6.5 12L13 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    function calLink(medium) {
      return CAL_BASE + '?utm_source=runvelo&utm_medium=' + medium + '&utm_campaign=v1_launch';
    }

    function parseHash() {
      const h = (window.location.hash || '').replace(/^#/, '');
      if (!h || h === 'q1') return { step: 1, answers: [] };
      let m = h.match(/^q2-([A-D])$/);
      if (m) return { step: 2, answers: [m[1]] };
      m = h.match(/^q3-([A-D])([A-D])$/);
      if (m) return { step: 3, answers: [m[1], m[2]] };
      m = h.match(/^result-([A-D])([A-D])([A-D])$/);
      if (m) return { step: 'result', answers: [m[1], m[2], m[3]] };
      return { step: 1, answers: [] };
    }

    function setHash(state) {
      let h = '';
      if (state.step === 1) h = 'q1';
      else if (state.step === 2) h = 'q2-' + state.answers[0];
      else if (state.step === 3) h = 'q3-' + state.answers[0] + state.answers[1];
      else if (state.step === 'result') h = 'result-' + state.answers.join('');
      const target = '#' + h;
      if (window.location.hash !== target) {
        window.history.pushState(null, '', target);
      }
    }

    function render() {
      const state = parseHash();
      if (state.step === 'result') {
        renderResult(state.answers);
      } else {
        renderQuestion(state);
      }
    }

    function renderQuestion(state) {
      const q = QUESTIONS[state.step - 1];
      const totalSteps = QUESTIONS.length;
      const progress = Array.from({ length: totalSteps }, (_, i) => {
        return '<span class="quiz-progress__dot' + (i < state.step ? ' is-active' : '') + '"></span>';
      }).join('');

      const opts = q.options
        .map((opt) => {
          return (
            '<button type="button" class="quiz-option" data-answer="' + opt.id + '">' +
            '<span class="quiz-option__letter" aria-hidden="true">' + opt.id + '</span>' +
            '<span>' + escapeHtml(opt.text) + '</span>' +
            '</button>'
          );
        })
        .join('');

      root.innerHTML =
        '<div class="quiz-progress" aria-hidden="true">' + progress + '</div>' +
        '<div class="quiz-card__step">Question ' + state.step + ' of ' + totalSteps + '</div>' +
        '<h2 class="quiz-card__question">' + escapeHtml(q.text) + '</h2>' +
        '<div class="quiz-options" role="list">' + opts + '</div>';

      root.querySelectorAll('.quiz-option').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.classList.contains('is-selected')) return;
          root.querySelectorAll('.quiz-option').forEach((b) => b.classList.remove('is-selected'));
          btn.classList.add('is-selected');
          const answer = btn.getAttribute('data-answer');
          const newAnswers = state.answers.slice(0, state.step - 1).concat(answer);
          window.setTimeout(() => {
            if (state.step < QUESTIONS.length) {
              setHash({ step: state.step + 1, answers: newAnswers });
            } else {
              setHash({ step: 'result', answers: newAnswers });
            }
            render();
            // Scroll the card into view on small screens for the next question
            window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
          }, 600);
        });
      });

      // Move focus to the question heading for screen-reader users
      const heading = root.querySelector('.quiz-card__question');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }

    function renderResult(answers) {
      const [q1, q2, q3] = answers;
      const isDIY = q1 === 'A' && (q2 === 'A' || q3 === 'A');
      let result;
      if (isDIY) result = resultDIY();
      else if (q1 === 'A') result = resultFounder(q3);
      else if (q1 === 'B') result = resultOrg();
      else if (q1 === 'C') result = resultFractional();
      else result = resultRecruiter();

      const buttons = result.buttons
        .map((b) => {
          const target = b.external ? ' target="_blank" rel="noopener"' : '';
          const cls = b.style === 'primary' ? 'btn btn--primary'
            : b.style === 'outline' ? 'btn btn--outline'
            : 'btn btn--text';
          return '<a href="' + b.href + '" class="' + cls + '"' + target + '>' +
            escapeHtml(b.label) + ' <span class="arrow" aria-hidden="true">→</span></a>';
        })
        .join('');

      root.innerHTML =
        '<div class="quiz-result">' +
        '<div class="quiz-result__eyebrow">Your recommendation</div>' +
        '<h2 class="quiz-result__headline">' + escapeHtml(result.headline) + '</h2>' +
        '<div class="quiz-result__body">' + result.body + '</div>' +
        '<div class="quiz-result__buttons">' + buttons + '</div>' +
        '<p class="quiz-result__retake"><a href="#q1">Retake the quiz</a></p>' +
        '</div>';

      const headline = root.querySelector('.quiz-result__headline');
      if (headline) {
        headline.setAttribute('tabindex', '-1');
        headline.focus({ preventScroll: true });
      }

      bindNewsletterForms(root);
    }

    function resultDIY() {
      // The newsletter form posts to data-endpoint. While Cowork is wiring up
      // the real automation, leave data-endpoint empty — the submit handler
      // falls back to mailto so signups still reach Hayden.
      // TODO[cowork]: set data-endpoint to the real POST URL when ready.
      const newsletterBlock =
        '<div class="newsletter-block">' +
          '<div class="newsletter-block__eyebrow">Want monthly tips like this?</div>' +
          '<h3 class="newsletter-block__headline">Get the AI Fit newsletter.</h3>' +
          '<p class="newsletter-block__sub">Practical AI for small business owners. One short email a month. Unsubscribe in one click.</p>' +
          '<form class="newsletter-form" data-newsletter data-endpoint="" data-source="quiz_diy" novalidate>' +
            '<label class="visually-hidden" for="newsletter-email">Email</label>' +
            '<input id="newsletter-email" class="newsletter-form__input" type="email" name="email" required placeholder="your@email.com" autocomplete="email">' +
            '<button type="submit" class="btn btn--primary newsletter-form__submit">Subscribe <span class="arrow" aria-hidden="true">→</span></button>' +
          '</form>' +
          '<p class="newsletter-form__note">No spam. The first issue lands within 30 days.</p>' +
        '</div>';

      return {
        headline: 'You might be closer than you think.',
        body:
          '<p><strong>Try this first.</strong></p>' +
          '<p>Spend 15 minutes writing down the five things you do every week that you hate doing. The boring stuff — follow-ups, data entry, the weekly report you put off until Sunday night. AI can probably do most of them.</p>' +
          '<p>Pick the worst one. Open ChatGPT or Claude and just describe what you\'re doing in plain English — like you\'re explaining it to a friend, not writing a prompt. Ask it to help you set up a process for it. See how far you get.</p>' +
          '<p>If you got most of the way there on your own, you don\'t need me. If you got stuck, fine — book the call. We\'ll skip the discovery part and go straight to what broke.</p>' +
          newsletterBlock,
        buttons: [
          { label: 'Book a call anyway', href: calLink('quiz_diy'), style: 'text', external: true },
        ],
      };
    }

    function resultFounder(q3) {
      const leadByQ3 = {
        A: '<p>"Hours back" is the right outcome to chase. Most founders who land here have three or four obvious places where AI saves real time — marketing ops, weekly reporting, customer comms, lead qualification. The hard part isn\'t finding them. It\'s knowing which one to start with.</p>',
        B: "<p>A working system is exactly what Velo's Track A is built for. You get a live dashboard for your business, weekly snapshots, and AI-powered strategy and delivery on a single retainer.</p>",
        C: '<p>Trained team is a longer arc than a retainer alone — but the operating-system layer is where it starts. Get the system right and the training writes itself, because the team is using it every day.</p>',
        D: '<p>Roadmap-first is the right instinct. The 90-day sprint exists for exactly this — six weeks to map AI to your business, prioritized by leverage, with cost and effort attached.</p>',
      };
      return {
        headline: 'A system underneath your business.',
        body:
          (leadByQ3[q3] || leadByQ3.A) +
          '<p><strong>What I recommend:</strong> a 30-minute discovery call. No pitch. We just walk through your actual workflow and figure out if there\'s a fit. If there isn\'t, I\'ll tell you straight.</p>',
        buttons: [
          { label: 'Book the call', href: calLink('quiz_founder'), style: 'primary', external: true },
          { label: 'Or see how Velo works', href: 'index.html#how', style: 'text' },
        ],
      };
    }

    function resultOrg() {
      return {
        headline: 'AI inside how your team already works.',
        body:
          '<p>Most AI deployments inside organizations fail because they ask the team to change before AI delivers any value. Your team doesn\'t have time for that. They have actual work, actual tools, actual constraints.</p>' +
          '<p>What I do is work the other direction — start with how the team operates today, find the leverage points, build AI into them. Sometimes that\'s an embedded advisory engagement. Sometimes it\'s a training program for a specific role. Sometimes it\'s a build sprint where I sit alongside your team and ship something concrete.</p>' +
          '<p>Pricing scoped per engagement, usually starts from a paid scoping week. The point of the call isn\'t to sell — it\'s to figure out if any of this fits your situation.</p>',
        buttons: [
          { label: 'Start the conversation', href: calLink('quiz_org'), style: 'primary', external: true },
          { label: "Or see what's possible", href: 'index.html#how', style: 'text' },
        ],
      };
    }

    function resultFractional() {
      return {
        headline: 'An embedded advisor, not another vendor.',
        body:
          '<p>Fractional usually means you want someone in the room — at the standups, the planning sessions, the moments where decisions about AI are getting made — not someone you call for a workshop and then never see again.</p>' +
          '<p>That\'s the way I work. Quarterly engagements, embedded in your existing rituals. I don\'t run my own meetings. I show up to yours.</p>' +
          '<p>Quickest path forward: a 30-minute call. We\'ll talk about scope, cadence, and whether the fit is real before either of us commits.</p>',
        buttons: [
          { label: 'Book the call', href: calLink('quiz_fractional'), style: 'primary', external: true },
          { label: "Or see what's been built", href: 'index.html#numbers', style: 'text' },
        ],
      };
    }

    function resultRecruiter() {
      return {
        headline: "Glad you're looking.",
        body:
          '<p>If you\'re sizing me up: the Velo practice is the case study. Four client engagements running on one system, built in six weeks. The video at the top of the page is one of the deliverables.</p>' +
          '<p>What I\'m open to: fractional advisory, training engagements, and selective build work for organizations who want someone embedded. Not interested in full-time IC roles or pure "AI strategy" deck-shipping.</p>' +
          '<p>Easiest first step: connect on LinkedIn or shoot me an email. The discovery call is also fine if you want to talk live, but for hiring conversations specifically I\'d usually start with email.</p>',
        buttons: [
          { label: 'LinkedIn', href: 'https://www.linkedin.com/in/hayden-barnes', style: 'primary', external: true },
          {
            label: 'Email',
            href: 'mailto:hayden.barnes044@gmail.com?subject=' + encodeURIComponent('Velo - saw the quiz'),
            style: 'text',
          },
        ],
      };
    }

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    window.addEventListener('hashchange', render);
    render();
  }
})();
