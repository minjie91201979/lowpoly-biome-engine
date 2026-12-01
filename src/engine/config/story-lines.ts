/** 任务 / 商店 / 强化 / 存档优先台词（乡土短句） */

export const STORY = {
  chiefOfferTitle: '平原边上的事',
  chiefOfferBody:
    '平原边上荒兽扎堆，踩坏草料不说，还吓牲口。你若肯跑一趟，帮村里收拾五只，我按乡例给你铜板。',
  chiefOfferAccept: '我去',
  chiefOfferAfter: '出村往东边传石走。打完了回我这儿销号，别在野地里歇太久。',
  chiefHuntProgress: '数还没够。平原的兽皮糙，小心别硬扛。',
  chiefHuntProgressMountain: '雪山冷，回村喝口热水再报数。',
  chiefTurnInPlains:
    '五只清干净了？好。这点金和草甸纤维你拿着——纤维别扔，铁柱看了会问你要。',
  chiefAfterPlains:
    '他铺子里缺粗铁。你若路上顺手挖两块，或打兽时捡着了，送他那儿。',
  chiefOfferMountainTitle: '雪山边上的事',
  chiefOfferMountainBody:
    '雪山那头也不安生。你刃若利索了，再帮村里走一遭，六只即可。路滑，别逞能。',
  chiefTurnInMountain:
    '两头野地都压下去了，钟就暂时少敲几回。你在井边留个脚力，累了记得歇——村里认你这趟跑动。',
  chiefIdleDone: '边上还乱，你乐意就再清清。眼下先歇口气也行。',
  chiefRedirectOre: '粗铁的事找铁柱，他铺子在西北边，炉火亮着那栋。',
  chiefRepeatTitle: '再清一清',
  chiefRepeatBody: '边上还不安生。你乐意再跑一趟，铜板照旧给——只是少些。去哪？',
  chiefRepeatAccept: '行，我再去一趟。',

  smithNeedOre: '粗铁四块。挖的、打兽掉的都算。凑齐了站这儿，我给你看火色。',
  smithOreProgress: '铁不够火候就闷着。再弄点来。',
  smithOreTurnIn: '成。这点辛苦钱你拿着。要升刃，金币和料子照单子来，我不定虚价。',
  smithHint: '出门的刃跟锄头不是一套。你要是手上有粗铁，拿来；我按老规矩给你淬边，不赊火。',
  smithUpgradeOk: '刃口亮了。别拿去砍石头，砍兽。',
  smithUpgradeFail: '料不够。我炉子不烧空火。',
  smithMax: '这刃已经到头了，再打也是空耗炭火。',

  shopOpen: '回血药十二金一瓶。现钱。喝了能撑一阵，别指望起死回生。',
  shopBought: '钱货两清。下次还来，账好算。',
  shopNoGold: '铜板不够就先去野地里转转，别在我柜台前叹气。',

  saveTitle: '歇脚存档',
  saveBody: '把眼下的盘缠、刃档和手头的事记在心里？',
  saveOk: '脚踏实地，才记得住回家的路。',
  reviveToast: '回村了。先站稳，再说话。',
  reviveNoSave: '尚未存档，已回村。',
  potionUsed: '喝下一瓶回血药，精神好些了。',
  potionEmpty: '药瓶空了。',
} as const;
