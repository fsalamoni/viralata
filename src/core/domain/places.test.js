import { describe, expect, it } from 'vitest';
import { buildPlaces, placeBar, placeHome, placeOf, placeTop } from './places';

const clubs = [
  { id: 'sol', name: 'Abrigo Sol', my_role: 'admin' },
  { id: 'lua', name: 'Casa Lua', my_role: 'member', my_permissions: { finance: true } },
  { id: 'mar', name: 'Lar do Mar', my_role: 'member' },
];
const communities = [
  { id: 'c1', name: 'Turma', my_role: 'admin' },
  { id: 'c2', name: 'Bairro', my_role: 'member' },
];
const places = buildPlaces({ uid: 'u', clubs, communities });
const labels = (items) => items.map((i) => i.label);

describe('lugares', () => {
  it('lista só o que a pessoa administra ou onde tem tarefa', () => {
    expect(places.map((p) => p.key)).toEqual(['personal', 'shelter:sol', 'shelter:lua', 'community:c1']);
    expect(buildPlaces({ uid: 'u', isPlatformAdmin: true }).map((p) => p.key)).toEqual(['personal', 'admin']);
    // Dono sem documento de equipe continua sendo dono.
    expect(buildPlaces({ uid: 'u', clubs: [{ id: 'x', created_by: 'u' }] })[1].can('finance')).toBe(true);
  });

  it('o endereço diz o lugar, e página pública é da área da pessoa', () => {
    const at = (path) => placeOf(places, path).key;
    expect(at('/organizacoes/sol/admin')).toBe('shelter:sol');
    expect(at('/organizacoes/sol/eventos/1')).toBe('shelter:sol');
    expect(at('/organizacoes/sol')).toBe('personal');
    expect(at('/organizacoes/outro/admin')).toBe('personal');
    expect(at('/comunidade/c1')).toBe('community:c1');
    expect(at('/comunidade/c2')).toBe('personal');
    expect(at('/comunidade')).toBe('personal');
    expect(at('/admin/usuarios')).toBe('personal');
    expect(at('/perfil')).toBe('personal');
  });

  it('com gestão própria, a página da comunidade é pública', () => {
    const split = buildPlaces({ uid: 'u', clubs, communities, manageArea: true });
    const at = (path) => placeOf(split, path).key;
    expect(at('/comunidade/c1')).toBe('personal');
    expect(at('/comunidade/c1/eventos/1')).toBe('personal');
    expect(at('/comunidade/c1/gestao')).toBe('community:c1');
    expect(at('/comunidade/c2/gestao')).toBe('personal');
    expect(placeHome(split, 'community:c1')).toBe('/comunidade/c1/gestao');
    expect(labels(placeBar(split[3]))).toEqual(['Pessoas', 'Eventos', 'Convites', 'Dados']);
  });

  it('a barra tem até cinco itens e respeita as permissões do abrigo', () => {
    const [mine, sol, lua, turma] = places;
    for (const place of places) expect(placeBar(place).length).toBeLessThanOrEqual(5);
    expect(labels(placeBar(mine, { signedIn: false }))).toContain('Entrar');
    expect(labels(placeBar(mine))).toContain('Minha área');
    expect(labels(placeBar(sol))).toEqual(['Início', 'Animais', 'Pedidos', 'Mural', 'Tarefas']);
    expect(labels(placeBar(lua))).toEqual(['Início', 'Contas', 'Tarefas']);
    expect(labels(placeBar(turma))).toContain('Ajustes');
    expect(placeTop(sol)).toEqual([]);
    expect(labels(placeTop(mine, { market: true }))).toEqual(['Pets', 'Abrigos', 'Comunidades', 'Eventos', 'Mercado', 'Conversas', 'Minha área']);
    expect(labels(placeTop(mine, { switcher: true }))).not.toContain('Minha área');
  });

  it('a entrada volta ao último lugar, se ele ainda existir', () => {
    expect(placeHome(places, 'shelter:sol')).toBe('/organizacoes/sol/admin');
    expect(placeHome(places, 'personal', 'shelter_staff:sol')).toBe('/feed');
    expect(placeHome(places, null, 'shelter_staff:sol')).toBe('/organizacoes/sol/admin');
    expect(placeHome(places, null, 'shelter_staff:saiu')).toBe('/feed');
    expect(placeHome(places, null, undefined)).toBe('/feed');
  });

  it('quem não adota não vê pets no menu nem cai no feed', () => {
    const off = { adopts: false };
    expect(labels(placeBar(places[0], off))).toEqual(['Abrigos', 'Comunidades', 'Eventos', 'Conversas', 'Minha área']);
    expect(labels(placeTop(places[0], off))).not.toContain('Pets');
    expect(labels(placeBar(places[1], off))).toEqual(labels(placeBar(places[1])));
    expect(placeHome(places, null, undefined, off)).toBe('/organizacoes/sol/admin');
    expect(placeHome(places, 'personal', undefined, off)).toBe('/perfil');
    expect(placeHome(places.slice(0, 1), null, undefined, off)).toBe('/perfil');
  });

  it('na gestão de um lugar alheio, a administração continua no lugar dela', () => {
    const admin = buildPlaces({ uid: 'u1', isPlatformAdmin: true });
    expect(placeOf(admin, '/organizacoes/x/admin').type).toBe('admin');
    expect(placeOf(admin, '/comunidade/x/gestao').type).toBe('admin');
    expect(placeOf(admin, '/organizacoes/x').type).toBe('personal');
    expect(placeOf(buildPlaces({ uid: 'u1' }), '/organizacoes/x/admin').type).toBe('personal');
  });
});
