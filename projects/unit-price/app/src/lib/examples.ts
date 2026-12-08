// 처음 써 보는 사람을 위한 예시(상표·가게 이름 없음, 값은 계산을 보여 주려는 예시).
import { blankItem, type ItemInput } from './compare';

const it = (id: string, name: string, price: string, amount: string, unit: ItemInput['unit'], extra: Partial<ItemInput> = {}): ItemInput => ({ ...blankItem(id, unit), name, price, amount, ...extra });

export type ExampleId = 'milk' | 'tissue' | 'detergent';

export const EXAMPLES: Record<ExampleId, { title: string; items: ItemInput[] }> = {
  milk: {
    title: '우유 900ml vs 2.3L',
    items: [it('i1', '우유 작은 것', '2,650', '900', 'ml'), it('i2', '우유 큰 것', '5,480', '2.3', 'L')],
  },
  tissue: {
    title: '휴지 30롤 vs 24롤 1+1',
    items: [it('i1', '휴지 30롤', '18,900', '30', '롤'), it('i2', '휴지 24롤', '21,900', '24', '롤', { promo: '1+1' })],
  },
  detergent: {
    title: '세제 4가지',
    items: [
      it('i1', '세제 1kg', '6,900', '1', 'kg'),
      it('i2', '세제 2.5kg', '13,900', '2.5', 'kg'),
      it('i3', '세제 리필', '9,800', '800', 'g', { packs: 2 }),
      it('i4', '세제 3kg', '19,800', '3', 'kg', { promo: 'pct', off: '20' }),
    ],
  },
};
