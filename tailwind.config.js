/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        auth: { canvas: 'var(--color-auth-canvas)' },
        'ai-panel': { DEFAULT: 'var(--color-ai-panel)', line: 'var(--color-ai-panel-line)' },
        drawer: { scrim: 'var(--color-drawer-scrim)' },
        field: { filled: 'var(--color-field-filled)', invalid: 'var(--color-field-invalid)' },
        planning: {
          ink: 'var(--color-planning-ink)', muted: 'var(--color-planning-muted)', subtle: 'var(--color-planning-subtle)',
          line: 'var(--color-planning-line)', 'row-line': 'var(--color-planning-row-line)', canvas: 'var(--color-planning-canvas)',
          head: 'var(--color-planning-head)', period: 'var(--color-planning-period)',
          success: 'var(--color-planning-success)', 'success-fg': 'var(--color-planning-success-fg)',
          danger: 'var(--color-planning-danger)', 'danger-border': 'var(--color-planning-danger-border)',
          warning: 'var(--color-planning-warning)', 'warning-border': 'var(--color-planning-warning-border)',
        },
        // Brand orange (active tab, primary buttons)
        brand: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fda55b',
          500: '#fb923c', // Figma primary — active tab, primary buttons
          600: '#f97316',
          700: '#ea580c',
        },
        // Sidebar navy — 700 is the exact brand blue from the Fiztex logo (#274185).
        navy: {
          50: '#eef1f8',
          100: '#dbe2f0',
          400: '#5670a8',
          500: '#3a5490',
          600: '#2e4a89',
          700: '#274185',
          800: '#1f3570',
          900: '#182a5c',
          950: '#101d42',
        },
        // Семантические токены из макета Figma — см. :root в src/index.css.
        // Добавлены поверх шкал brand/navy, которые сознательно не тронуты:
        // на них висит вся существующая вёрстка.
        ink: 'var(--color-text-primary)',
        muted: 'var(--color-text-muted)',
        subtle: 'var(--color-text-subtle)',
        sidebar: {
          nav: 'var(--color-sidebar-nav-text)',
          heading: 'var(--color-sidebar-heading-text)',
        },
        link: 'var(--color-link)',
        line: 'var(--color-border-default)',
        journal: {
          grid: 'var(--color-journal-grid)',
          hatch: 'var(--color-journal-hatch)',
          'hatch-bg': 'var(--color-journal-hatch-bg)',
        },
        surface: 'var(--color-surface)',
        canvas: 'var(--color-canvas)',
        disabled: 'var(--color-bg-disabled)',
        info: {
          bg: 'var(--color-info-bg)',
          badge: 'var(--color-info-badge-bg)',
          fg: 'var(--color-info-fg)',
        },
        // Типы событий школьного календаря и статус занятий.
        vacation: {
          bg: 'var(--color-vacation-bg)',
          fg: 'var(--color-vacation-fg)',
        },
        holiday: {
          bg: 'var(--color-holiday-bg)',
          fg: 'var(--color-holiday-fg)',
        },
        neutral: {
          bg: 'var(--color-neutral-bg)',
          fg: 'var(--color-neutral-fg)',
        },
        'no-lessons': {
          bg: 'var(--color-no-lessons-bg)',
          fg: 'var(--color-no-lessons-fg)',
        },
        pill: {
          active: 'var(--color-pill-active-bg)',
        },
        success: {
          bg: 'var(--color-success-bg)',
          fg: 'var(--color-success-fg)',
          border: 'var(--color-success-border)',
        },
        attention: {
          bg: 'var(--color-attention-bg)',
          fg: 'var(--color-attention-fg)',
        },
        danger: {
          bg: 'var(--color-danger-bg)',
        },
        warning: {
          bg: 'var(--color-warning-bg)',
        },
        // Карточка урока (2067:9326 и состояния).
        lesson: {
          hero: 'var(--color-lesson-hero-bg)',
        },
        cancelled: {
          bg: 'var(--color-cancelled-bg)',
          fg: 'var(--color-cancelled-fg)',
        },
      },
      fontFamily: {
        // Geist — шрифт макета (Figma). Грузится с Google Fonts в index.html, с кириллицей
        // (в т. ч. казахские буквы — подмножество cyrillic-ext).
        sans: ['Geist', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        26: 'var(--text-26)',
        // Кегли макета, которых нет в шкале Tailwind.
        // Заменяют text-[10px] / text-[11px] / text-[13px] в вёрстке.
        10: 'var(--text-10)',
        11: 'var(--text-11)',
        13: 'var(--text-13)',
        15: 'var(--text-15)',
        28: 'var(--text-28)',
        32: 'var(--text-32)',
        // Заголовок синей панели входа (2460:4665).
        40: 'var(--text-40)',
        // Средний балл в шторке ученика (2460:3543).
        22: 'var(--text-22)',
      },
      height: {
        // «Залитое» поле входа (2460:4665).
        'field-lg': 'var(--size-field-lg)',
        // Кнопка действия в карточке шторки («Скопировать», 2460:3729).
        action: 'var(--size-action)',
        // Ряды таймлайна занятости: 70px просмотр (2015:11009), 60px правка
        // (2015:11496). Обе высоты вне 4px-шкалы Tailwind — заведены явно,
        // чтобы не разъезжались между режимами.
        'slot-row': '70px',
        'slot-row-edit': '60px',
        // Ячейка месячной сетки школьного календаря (2015:10227).
        'slot-row-lg': '72px',
        // Журнал посещаемости учителя за месяц (2170:2360): шапка дней и строка ученика.
        'journal-head': '52px',
        'journal-row': '44px',
      },
      borderRadius: {
        'planning-panel': 'var(--radius-planning-panel)',
        'planning-modal': 'var(--radius-planning-modal)',
        'auth-card': 'var(--radius-auth-card)',
        'auth-panel': 'var(--radius-auth-panel)',
        'field-lg': 'var(--radius-field-lg)',
        // Плашка-подсказка `Callout` (2460:4758).
        callout: '20px',
        'drawer-card': 'var(--radius-drawer-card)',
        action: 'var(--radius-action)',
      },
      gridTemplateColumns: {
        'planning-editor': 'var(--grid-planning-editor)',
        'access-request': 'var(--grid-access-request)',
        'access-decision': 'var(--grid-access-decision)',
        'data-row': 'var(--grid-data-row)',
        'ksp-header': 'var(--grid-ksp-header)',
        'ksp-stages': 'var(--grid-ksp-stages)',
        'ksp-stages-edit': 'var(--grid-ksp-stages-edit)',
        'teacher-card': 'var(--grid-teacher-card)',
        'study-access-row': 'var(--grid-study-access-row)',
      },
      width: {
        // Переключатель нескольких классов учителя (2200:4727).
        'class-switcher': '220px',
        // Колонка «ВРЕМЯ» в сетке занятости (2015:10997) — вне 4px-шкалы.
        'slot-time-col': '100px',
        // Селектор фильтра подстраниц расписания (2015:12037).
        'filter-select': '200px',
        // Журнал посещаемости учителя (2170:2360): колонка ФИО и колонка дня.
        'journal-name': '200px',
        'journal-day': '50px',
        // Фиксированные колонки таблицы событий календаря (2015:9782).
        // Колонка «ДАТЫ» тянется, остальные держат ширину — как в макете.
        'col-event-title': '200px',
        'col-event-type': '180px',
        'col-event-scope': '150px',
        'col-event-actions': '60px',
        // Колонки таблицы учебников (Figma 2149:3157). «Название» тянется, остальные держат ширину.
        'col-textbook-type': '72px',
        'col-textbook-class': '112px',
        'col-textbook-subject': '210px',
        'col-textbook-period': '250px',
        'col-textbook-actions': '262px',
      },
      minWidth: {
        journal: '960px',
        'planning-table': 'var(--size-planning-table)',
        // Ниже этого сетка занятости уезжает в свой горизонтальный скролл,
        // чтобы дни не схлопывались в нечитаемые колонки.
        'slot-grid': '640px',
        // Таблица учебников: пять колонок держат ширину, и уже этого «Название» схлопывается —
        // таблица уходит в свой горизонтальный скролл, как сетка занятости.
        'textbook-table': '1120px',
      },
      minHeight: {
        'planning-state': 'var(--size-planning-state)',
        'comment-field': 'var(--size-comment-field)',
        // Две колонки экрана занятости равной высоты (2015:11068): в макете
        // 935px при артборде 1080, здесь — нижняя граница, дальше по контенту.
        'availability-columns': '36rem',
      },
      letterSpacing: {
        // Подписи селекторов-фильтров (2015:12038).
        filter: '0.5px',
        // Крупные заголовки экранов входа: 36–40 px со сжатием -0.5 (2460:4665).
        display: '-0.5px',
        // Код ученика: маска «•••• ••••» и выданный код (2460:3543 / 2460:3729).
        'code-mask': '3px',
        code: '1.5px',
      },
      maxWidth: {
        'planning-dialog': 'var(--size-planning-dialog)',
        'planning-version-upload': 'var(--size-planning-version-upload)',
        'planning-confirm': 'var(--size-planning-confirm)',
        'planning-topic': 'var(--size-planning-topic)',
        'comment-dialog': 'var(--size-comment-dialog)',
        // Ширина текста пустых состояний: 340px при 13px (2015:11338)
        // и 400px при 14px (2015:11167). Обе вне шкалы Tailwind.
        'state-text': '340px',
        'state-text-wide': '400px',
        // Ширина модалки «Новое событие» (2015:10714).
        'modal-form': '480px',
        'auth-card': 'var(--size-auth-card)',
        'auth-form': 'var(--size-auth-form)',
        drawer: 'var(--size-drawer)',
        'drawer-narrow': 'var(--size-drawer-narrow)',
      },
      maxHeight: {
        // Скролл-список классов в модалке события (2015:10760).
        'class-list': '320px',
      },
      borderWidth: {
        // Рамка активного слота и кнопки «Отменить» (2015:12018, 2015:11553).
        1.5: '1.5px',
      },
      backgroundImage: {
        // «Штриховка · неактивный урок» (Figma 3114:4087): шаг 8 px по горизонтали = 5,66 px поперёк.
        'journal-hatch':
          'repeating-linear-gradient(135deg, var(--color-journal-hatch) 0 2.5px, var(--color-journal-hatch-bg) 2.5px 5.66px)',
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.08)',
        pop: '0 10px 30px -10px rgba(15, 23, 42, 0.25)',
        popover: 'var(--shadow-popover)',
        panel: 'var(--shadow-panel)',
        slot: 'var(--shadow-slot)',
        dialog: 'var(--shadow-dialog)',
        toast: 'var(--shadow-toast)',
        'toast-error': 'var(--shadow-toast-error)',
        soft: 'var(--shadow-soft)',
        tile: 'var(--shadow-tile)',
        raised: 'var(--shadow-raised)',
        auth: 'var(--shadow-auth)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'scale-in': {
          from: { opacity: '0', transform: 'translateY(6px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateX(16px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'fade-out': { from: { opacity: '1' }, to: { opacity: '0' } },
        // Боковая шторка (`Modal placement="right"`) выезжает из-за правого края и уезжает
        // туда же: заметка дизайнера к кадру T1 — «страница должна плавно открываться».
        'drawer-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'drawer-out': { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-in': 'fade-in 0.15s ease-out',
        'scale-in': 'scale-in 0.16s ease-out',
        'slide-in': 'slide-in 0.2s ease-out',
        // `forwards` держит конечный кадр до размонтирования: без него шторка на миг
        // вернулась бы на место между концом анимации и закрытием.
        'fade-out': 'fade-out 0.2s ease-in forwards',
        'drawer-in': 'drawer-in 0.26s cubic-bezier(0.22, 1, 0.36, 1)',
        'drawer-out': 'drawer-out 0.2s cubic-bezier(0.4, 0, 1, 1) forwards',
      },
    },
  },
  plugins: [],
};
