import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, dictionaries, en, translate, ua } from '../index';
import type { I18nKey } from '../index';

describe('i18n localization dictionaries', () => {
  it('uses ua as the default locale', () => {
    expect(DEFAULT_LOCALE).toBe('ua');
  });

  it('has identical key sets in ua and en with no empty strings', () => {
    const uaKeys = Object.keys(ua).sort();
    const enKeys = Object.keys(en).sort();

    expect(uaKeys).toEqual(enKeys);
    expect(uaKeys.length).toBeGreaterThan(50);

    for (const key of uaKeys as I18nKey[]) {
      expect(ua[key].trim().length, `ua[${key}] should not be empty`).toBeGreaterThan(0);
      expect(en[key].trim().length, `en[${key}] should not be empty`).toBeGreaterThan(0);
      expect(dictionaries.ua[key]).toBe(ua[key]);
      expect(dictionaries.en[key]).toBe(en[key]);
    }
  });

  it('includes authentic Ukrainian and English Catan terminology', () => {
    expect(translate('ua', 'piece.settlement')).toBe('Поселення');
    expect(translate('ua', 'piece.city')).toBe('Місто');
    expect(translate('ua', 'piece.road')).toBe('Дорога');
    expect(translate('ua', 'piece.robber')).toBe('Розбійник');

    expect(translate('ua', 'resource.lumber')).toBe('Дерево');
    expect(translate('ua', 'resource.brick')).toBe('Глина');
    expect(translate('ua', 'resource.wool')).toBe('Вівця');
    expect(translate('ua', 'resource.grain')).toBe('Пшениця');
    expect(translate('ua', 'resource.ore')).toBe('Руда');

    expect(translate('ua', 'devCard.knight.name')).toBe('Лицар');
    expect(translate('ua', 'devCard.roadBuilding.name')).toBe('Будівництво доріг');
    expect(translate('ua', 'devCard.yearOfPlenty.name')).toBe('Рік достатку');
    expect(translate('ua', 'devCard.monopoly.name')).toBe('Монополія');
    expect(translate('ua', 'devCard.victoryPoint.name')).toBe('Переможний бал');

    expect(translate('ua', 'award.longestRoad.name')).toBe('Найдовший шлях');
    expect(translate('ua', 'award.largestArmy.name')).toBe('Найбільша армія');

    expect(translate('en', 'piece.settlement')).toBe('Settlement');
    expect(translate('en', 'award.longestRoad.name')).toBe('Longest Road');
    expect(translate('en', 'award.largestArmy.name')).toBe('Largest Army');

    expect(translate('ua', 'app.title')).toBe('Catan');
    expect(translate('en', 'app.title')).toBe('Catan');

    expect(translate('ua', 'log.title')).toBe('Хроніка острова');
    expect(translate('en', 'log.title')).toBe('Island Chronicle');
  });

  it('interpolates parameters cleanly in event logs and labels', () => {
    const uaLog = translate('ua', 'log.gainedResource', {
      player: 'Олена',
      count: 2,
      resource: translate('ua', 'resource.grain'),
    });
    expect(uaLog).toContain('Олена');
    expect(uaLog).toContain('2');
    expect(uaLog).toContain('Пшениця');
    expect(uaLog).not.toContain('{player}');
    expect(uaLog).not.toContain('{count}');
    expect(uaLog).not.toContain('{resource}');

    const enLog = translate('en', 'log.gainedResource', {
      player: 'Elena',
      count: 2,
      resource: translate('en', 'resource.grain'),
    });
    expect(enLog).toContain('Elena');
    expect(enLog).toContain('2');
    expect(enLog).toContain('Grain');
    expect(enLog).not.toContain('{player}');
    expect(enLog).not.toContain('{count}');
    expect(enLog).not.toContain('{resource}');
  });

  it('leaves unmatched placeholders intact when params are omitted', () => {
    const template = translate('en', 'discard.prompt');
    expect(template).toContain('{count}');
    const formatted = translate('en', 'discard.prompt', { count: 4 });
    expect(formatted).toContain('4');
    expect(formatted).not.toContain('{count}');
  });
});
