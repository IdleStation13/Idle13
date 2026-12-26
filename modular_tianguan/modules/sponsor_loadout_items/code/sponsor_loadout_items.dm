// SPONSOR_LOADOUT_ITEMS - 原天关赞助者配装条目（现对所有玩家开放）
//
// 天关赞助者/捐赠者限制已移除：加载后清空配装条目的个人 ckey 白名单与捐赠者等级限制，
// 让原本带 donator_only / donator_tier / ckeywhitelist 的配装条目全部对所有玩家可用。
// 蓝红球、天关专属玩偶与活动奖品等 TianGuan 专属条目不在此列（已随任务 #8 移除）。

/datum/loadout_item/New(category)
	. = ..()
	if(ckeywhitelist || donator_only || donator_tier)
		ckeywhitelist = null
		donator_only = FALSE
		donator_tier = DONATOR_TIER_NONE

// ——— 本仓库没有配装条目、需本模块新建的条目（对所有人开放） ———

/// 长气球盒 —— Toys 页签
/datum/loadout_item/toys/sponsor_box_of_long_balloons
	name = "box of long balloons"
	item_path = /obj/item/storage/box/balloons

/// B@L00NY 技能芯片 —— Other 页签
/datum/loadout_item/pocket_items/sponsor_b_l00ny_skillchip
	name = "B@L00NY skillchip"
	item_path = /obj/item/skillchip/job/clown

// ——— 额外追加职业限定的既有条目 ———

/// 需求指定：NTC（Nanotrasen Consultant）独有
/datum/loadout_item/head/razurathhat
	restricted_roles = list(JOB_NT_REP)

/datum/loadout_item/suit/razurathcoat
	restricted_roles = list(JOB_NT_REP)
