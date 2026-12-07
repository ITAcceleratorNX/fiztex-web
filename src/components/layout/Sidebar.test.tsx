import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Sidebar } from './Sidebar';

const role = vi.fn(() => 'TEACHER');

// Колокольчик ходит в API ленты — у меню своя проверка: показан ли он и кому.
vi.mock('./NotificationCenterButton', () => ({
  NotificationCenterButton: () => <button type="button">Уведомления</button>,
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ admin: { role: role(), fullName: 'Искаков Алишер' }, logout: vi.fn() }),
}));

function renderSidebar(path = '/homework') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar />
    </MemoryRouter>,
  );
}

function nav() {
  return screen.getByRole('navigation');
}

describe('Sidebar — свёрнутое состояние', () => {
  beforeEach(() => {
    localStorage.clear();
    role.mockReturnValue('TEACHER');
  });

  it('по умолчанию развёрнут: у пунктов видны подписи', () => {
    renderSidebar();

    expect(within(nav()).getByText('Текущий урок')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Свернуть меню' })).toBeInTheDocument();
  });

  it('сворачивается и разворачивается одной кнопкой', async () => {
    renderSidebar();

    await userEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));
    // Подписи исчезли, но пункты остались доступны — по имени из aria-label.
    expect(within(nav()).queryByText('Текущий урок')).not.toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: 'Текущий урок' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Развернуть меню' }));
    expect(within(nav()).getByText('Текущий урок')).toBeInTheDocument();
  });

  it('состояние переживает перезагрузку', async () => {
    const { unmount } = renderSidebar();
    await userEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));
    expect(localStorage.getItem('fiztex.sidebar.collapsed')).toBe('1');
    unmount();

    renderSidebar();
    expect(screen.getByRole('button', { name: 'Развернуть меню' })).toBeInTheDocument();
  });

  it('свёрнутая панель сохраняет верхний уровень и показывает группы иконками', async () => {
    renderSidebar();
    await userEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));
    const collapsed = within(nav()).getAllByRole('link').map((link) => link.getAttribute('href'));

    // Вложенные ссылки доступны при наведении на рельс; группа ведёт к сервисным
    // заявкам, а освобождения остаются отдельным пунктом иконками в рельсе.
    expect(collapsed).toContain('/service');
  });

  it('вложенные пункты в свёрнутой панели не показываются — от них остался бы один значок', async () => {
    role.mockReturnValue('SUPER_ADMIN');
    renderSidebar('/admin/users');

    // Развёрнутая ветка «Пользователи» открыта на своём маршруте.
    expect(within(nav()).getByRole('link', { name: 'Ученики' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));

    expect(within(nav()).queryByRole('link', { name: 'Ученики' })).not.toBeInTheDocument();
    // Сам раздел при этом остаётся кликабельным.
    expect(within(nav()).getByRole('link', { name: 'Пользователи' })).toBeInTheDocument();
  });

  it('свёрнутый рельс показывает все пункты, даже когда группы закрыты', async () => {
    // Это и есть смысл рельса: быстрый переход «всё сразу». Аккордеон прячет пункты в
    // широкой панели ради высоты, но узкая полоса вмещает их и без подписей.
    role.mockReturnValue('SUPER_ADMIN');
    renderSidebar('/dashboard');

    // В широкой панели группа закрыта — её пунктов нет.
    expect(within(nav()).queryByRole('link', { name: 'Классы' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));

    expect(within(nav()).getByRole('link', { name: 'Классы' })).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: 'Вступительные тесты' })).toBeInTheDocument();
  });

  it('наведение на рельс возвращает подписи, не разжимая панель в раскладке', async () => {
    role.mockReturnValue('TEACHER');
    renderSidebar();
    await userEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));

    const panel = screen.getByRole('complementary');
    const spacer = panel.parentElement as HTMLElement;
    expect(within(nav()).queryByText('Расписание')).not.toBeInTheDocument();

    fireEvent.mouseEnter(panel);
    expect(within(nav()).getByText('Расписание')).toBeInTheDocument();
    // Распорка осталась узкой — страница под панелью не сдвинулась.
    expect(spacer.className).toContain('w-[72px]');
    expect(panel.className).toContain('w-[220px]');

    fireEvent.mouseLeave(panel);
    expect(within(nav()).queryByText('Расписание')).not.toBeInTheDocument();
  });

  it('выход из панели доступен и в свёрнутом виде', async () => {
    renderSidebar();
    await userEvent.click(screen.getByRole('button', { name: 'Свернуть меню' }));

    expect(screen.getByRole('button', { name: 'Выйти' })).toBeInTheDocument();
  });
});

describe('Sidebar — группа заявок по ролям', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it.each([
    ['TEACHER', '/teacher-requests', 'Освобождения'],
    ['ADMIN', '/admin/teacher-requests', 'Освобождения учителей'],
  ] as const)('%s может свернуть и снова раскрыть группу заявок', async (currentRole, path, releaseLabel) => {
    role.mockReturnValue(currentRole);
    renderSidebar(path);

    const group = within(nav()).getByRole('button', { name: 'Заявки' });
    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav()).getByRole('link', { name: 'Сервисные заявки' })).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: releaseLabel })).toBeInTheDocument();

    await userEvent.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav()).queryByRole('link', { name: 'Сервисные заявки' })).not.toBeInTheDocument();
    expect(within(nav()).queryByRole('link', { name: releaseLabel })).not.toBeInTheDocument();

    await userEvent.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav()).getByRole('link', { name: 'Сервисные заявки' })).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: releaseLabel })).toBeInTheDocument();
  });
});

describe('Sidebar — группа заявок вне своих разделов', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('свёрнута, пока пользователь не в заявках, и раскрывается по нажатию', async () => {
    role.mockReturnValue('TEACHER');
    renderSidebar('/grades');

    const group = within(nav()).getByRole('button', { name: 'Заявки' });
    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav()).queryByRole('link', { name: 'Сервисные заявки' })).not.toBeInTheDocument();

    await userEvent.click(group);
    expect(within(nav()).getByRole('link', { name: 'Сервисные заявки' })).toBeInTheDocument();
  });
});

describe('Sidebar — группы-аккордеон', () => {
  beforeEach(() => {
    localStorage.clear();
    role.mockReturnValue('SUPER_ADMIN');
  });

  it('закрытая группа показывает число пунктов вместо самих пунктов', () => {
    renderSidebar('/dashboard');

    const group = screen.getByRole('button', { name: /Управление школой/i });
    expect(group).toHaveAttribute('aria-expanded', 'false');
    // Число — единственное, что закрытая группа может сказать о себе.
    expect(within(group).getByText('10')).toBeInTheDocument();
    expect(within(nav()).queryByRole('link', { name: 'Классы' })).not.toBeInTheDocument();
  });

  it('клик по заголовку открывает группу', async () => {
    renderSidebar('/dashboard');

    await userEvent.click(screen.getByRole('button', { name: /Управление школой/i }));

    expect(within(nav()).getByRole('link', { name: 'Классы' })).toBeInTheDocument();
  });

  it('переход в раздел открывает его группу сам', () => {
    renderSidebar('/admissions');

    expect(within(nav()).getByRole('link', { name: 'Вступительные тесты' })).toBeInTheDocument();
    // Соседняя группа при этом остаётся закрытой — иначе меню снова не поместится.
    expect(within(nav()).queryByRole('link', { name: 'Классы' })).not.toBeInTheDocument();
  });

  it('не показывает раздел кружков как действующий пункт меню', async () => {
    renderSidebar('/dashboard');
    await userEvent.click(screen.getByRole('button', { name: /Учебный процесс/i }));
    await userEvent.click(within(nav()).getByRole('button', { name: 'Заявки' }));

    expect(within(nav()).getByRole('link', { name: 'Сервисные заявки' })).toBeInTheDocument();
    expect(within(nav()).queryByRole('link', { name: 'Кружки и события' })).not.toBeInTheDocument();
    expect(within(nav()).queryByText(/нет API/i)).not.toBeInTheDocument();
  });

  it('открытая группа запоминается между заходами', async () => {
    const { unmount } = renderSidebar('/dashboard');
    await userEvent.click(screen.getByRole('button', { name: /Учебный процесс/i }));
    unmount();

    renderSidebar('/dashboard');
    expect(within(nav()).getByRole('link', { name: 'Журнал оценок' })).toBeInTheDocument();
  });

  it('у учителя групп нет — его меню не складывается', () => {
    role.mockReturnValue('TEACHER');
    renderSidebar();

    expect(screen.queryByRole('button', { name: /Управление школой/i })).not.toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: 'Расписание' })).toBeInTheDocument();
  });
});

describe('Sidebar — контраст и клавиатурный фокус', () => {
  beforeEach(() => {
    localStorage.clear();
    role.mockReturnValue('TEACHER');
  });

  it('различает активный пункт формой и начертанием, а неактивному задаёт контрастный токен и фокус', () => {
    renderSidebar('/my-schedule');

    const active = within(nav()).getByRole('link', { name: 'Расписание' });
    const inactive = within(nav()).getByRole('link', { name: 'Журнал оценок' });

    expect(active).toHaveClass('nav-fillets-active', 'bg-white', 'font-semibold');
    expect(inactive).toHaveClass('text-sidebar-nav', 'hover:text-white/80', 'focus-visible:ring-2');
  });

  it('использует отдельный контрастный токен и видимый фокус для подписей групп', () => {
    role.mockReturnValue('SUPER_ADMIN');
    renderSidebar('/dashboard');

    const group = screen.getByRole('button', { name: /Управление школой/i });

    expect(group).toHaveClass('text-sidebar-heading', 'hover:text-white/80', 'focus-visible:ring-2');
    expect(within(group).getByText('10')).toHaveClass('text-sidebar-heading');
  });

  it('сохраняет контраст подпунктов на раскрытой светлой подложке', () => {
    role.mockReturnValue('SUPER_ADMIN');
    renderSidebar('/students');

    const inactiveChild = within(nav()).getByRole('link', { name: 'Родители' });
    expect(inactiveChild).toHaveClass('text-navy-700', 'focus-visible:ring-2');
    expect(inactiveChild).not.toHaveClass('text-navy-700/80');
  });
});

describe('Sidebar — лента уведомлений', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('колокольчик есть у учителя — его ТЗ и описывает ленту', () => {
    role.mockReturnValue('TEACHER');
    renderSidebar();

    expect(screen.getByRole('button', { name: 'Уведомления' })).toBeInTheDocument();
  });

  it('у администрации колокольчик тоже есть — ТЗ Admin: расписание и опросы', () => {
    role.mockReturnValue('ADMIN');
    renderSidebar('/dashboard');

    expect(screen.getByRole('button', { name: 'Уведомления' })).toBeInTheDocument();
  });

  it('у психолога колокольчика нет: своих событий в ленте у него нет', () => {
    role.mockReturnValue('PSYCHOLOGIST');
    renderSidebar('/psychologist/tests');

    expect(screen.queryByRole('button', { name: 'Уведомления' })).not.toBeInTheDocument();
  });
});

describe('Sidebar — длинное ФИО', () => {
  beforeEach(() => {
    localStorage.clear();
    role.mockReturnValue('TEACHER');
  });

  function stubNameWidth(scrollWidth: number, clientWidth: number) {
    const name = screen.getByText('Искаков Алишер');
    Object.defineProperty(name, 'scrollWidth', { configurable: true, value: scrollWidth });
    Object.defineProperty(name, 'clientWidth', { configurable: true, value: clientWidth });
  }

  it('обрезанное имя читается целиком в подсказке по наведению и фокусу', () => {
    renderSidebar();
    stubNameWidth(260, 120);
    const profile = screen.getByRole('link', { name: /Искаков Алишер/ });

    fireEvent.focus(profile);

    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('Искаков Алишер');
    expect(profile).toHaveAttribute('aria-describedby', tip.id);
  });

  it('помещающееся имя подсказкой не дублирует', () => {
    renderSidebar();
    stubNameWidth(100, 120);

    fireEvent.mouseEnter(screen.getByRole('link', { name: /Искаков Алишер/ }));

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});
