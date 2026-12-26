/obj/item/book/manual/wiki/sop
	name = "标准作业程序手册"
	desc = "一本供船员快速查阅标准作业程序（SOP）的手册。"
	icon = 'modular_tianguan/modules/sop_book/icons/sop_books.dmi'
	icon_state = "sop_general"
	starting_author = "Tianguan SOP Committee"
	starting_title = "Standard Operating Procedure"
	abstract_type = /obj/item/book/manual/wiki/sop
	/// Intentionally blank until Idle Station has its own SOP pages.
	var/direct_wiki_url = ""

/obj/item/book/manual/wiki/sop/display_content(mob/living/user)
	if(!user?.client)
		return
	if(!direct_wiki_url)
		user.balloon_alert(user, "这本书是空的！")
		return
	credit_book_to_reader(user)
	if(user.client.byond_version < 516)
		if(tgui_alert(user, "这本书的页面将在你的浏览器中打开。你确定吗？", "打开SOP", list("Yes", "No")) != "Yes")
			return
	DIRECT_OUTPUT(user, link(direct_wiki_url))

/obj/item/book/manual/wiki/sop/general
	name = "通用SOP手册"
	icon_state = "sop_general"
	starting_title = "General SOP"

/obj/item/book/manual/wiki/sop/command
	name = "指挥SOP手册"
	icon_state = "sop_command"
	starting_title = "Command SOP"
/obj/item/book/manual/wiki/sop/security
	name = "安全SOP手册"
	icon_state = "sop_security"
	starting_title = "Security SOP"
/obj/item/book/manual/wiki/sop/medical
	name = "医疗SOP手册"
	icon_state = "sop_medical"
	starting_title = "Medical SOP"
/obj/item/book/manual/wiki/sop/cargo
	name = "供应SOP手册"
	icon_state = "sop_cargo"
	starting_title = "Cargo SOP"
/obj/item/book/manual/wiki/sop/service
	name = "服务SOP手册"
	icon_state = "sop_service"
	starting_title = "Service SOP"
/obj/item/book/manual/wiki/sop/science
	name = "科研SOP手册"
	icon_state = "sop_science"
	starting_title = "Science SOP"
/obj/item/book/manual/wiki/sop/engineering
	name = "工程SOP手册"
	icon_state = "sop_engineering"
	starting_title = "Engineering SOP"
/obj/item/book/manual/wiki/sop/central_command
	name = "中央指挥部SOP手册"
	icon_state = "sop_centcom"
	starting_title = "Central Command SOP"

// 团结联盟（UAR）—— 新增部门必须在这里有自己的一本 + 下面 switch 里有一条分支，
// 否则 tianguan_get_sop_book_type() 会落到函数末尾的默认值，发给玩家的是「通用SOP手册」。
/obj/item/book/manual/wiki/sop/uar
	name = "团结联盟SOP手册"
	desc = "一本供团结联盟公务员查阅标准作业程序（SOP）的手册。"
	icon_state = "sop_uar"
	starting_title = "UAR SOP"

// 天关模块化改动：让 PTech cart 售货机出售除中央指挥部外的 SOP 手册。
/obj/machinery/vending/cart
	products = list(
		/obj/item/disk/computer/medical = 10,
		/obj/item/disk/computer/engineering = 10,
		/obj/item/disk/computer/security = 10,
		/obj/item/disk/computer/ordnance = 10,
		/obj/item/disk/computer/quartermaster = 10,
		/obj/item/disk/computer/command/captain = 3,
		/obj/item/modular_computer/pda = 10,
		/obj/item/book/manual/wiki/sop/general = 5,
		/obj/item/book/manual/wiki/sop/command = 5,
		/obj/item/book/manual/wiki/sop/security = 5,
		/obj/item/book/manual/wiki/sop/medical = 5,
		/obj/item/book/manual/wiki/sop/cargo = 5,
		/obj/item/book/manual/wiki/sop/service = 5,
		/obj/item/book/manual/wiki/sop/science = 5,
		/obj/item/book/manual/wiki/sop/engineering = 5,
		/obj/item/book/manual/wiki/sop/uar = 5,
	)

/datum/outfit/job/proc/tianguan_get_sop_book_type(datum/job/equipped_job)
	if(istype(equipped_job, /datum/job/nanotrasen_consultant) || istype(equipped_job, /datum/job/blueshield))
		return /obj/item/book/manual/wiki/sop/central_command

	var/department_type = equipped_job.department_for_prefs || equipped_job.departments_list?[1]
	switch(department_type)
		if(/datum/job_department/captain, /datum/job_department/command)
			return /obj/item/book/manual/wiki/sop/command
		if(/datum/job_department/security)
			return /obj/item/book/manual/wiki/sop/security
		if(/datum/job_department/engineering)
			return /obj/item/book/manual/wiki/sop/engineering
		if(/datum/job_department/medical)
			return /obj/item/book/manual/wiki/sop/medical
		if(/datum/job_department/science)
			return /obj/item/book/manual/wiki/sop/science
		if(/datum/job_department/cargo)
			return /obj/item/book/manual/wiki/sop/cargo
		if(/datum/job_department/service)
			return /obj/item/book/manual/wiki/sop/service
		if(/datum/job_department/assistant)
			return /obj/item/book/manual/wiki/sop/general
		if(/datum/job_department/uar)
			return /obj/item/book/manual/wiki/sop/uar
		if(/datum/job_department/silicon)
			return null
		if(/datum/job_department/undefined)
			return /obj/item/book/manual/wiki/sop/general
	return /obj/item/book/manual/wiki/sop/general

/datum/outfit/job/post_equip(mob/living/carbon/human/equipped, visuals_only = FALSE)
	. = ..()
	if(visuals_only)
		return

	var/datum/job/equipped_job = SSjob.get_job_type(jobtype)
	if(!equipped_job)
		equipped_job = SSjob.get_job(equipped.job)
	if(!equipped_job)
		return
	if(!(equipped_job.job_flags & JOB_CREW_MEMBER))
		return

	var/sop_book_type = tianguan_get_sop_book_type(equipped_job)
	if(!sop_book_type)
		return
	if(locate(sop_book_type) in equipped)
		return

	equipped.equip_to_storage(new sop_book_type(equipped), ITEM_SLOT_BACK, indirect_action = TRUE, del_on_fail = TRUE)
