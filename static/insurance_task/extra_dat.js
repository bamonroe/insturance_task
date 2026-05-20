import {tparse} from "./submodules/logic_sub/main.js";

// This function sets some data for use later
export function set_extra(full_dat, gen_config) {
	let extra_dat = gen_config["extra_dat"];
	for (let i in extra_dat) {
		let ldat = extra_dat[i];
		full_dat[i] = tparse.handle(ldat, full_dat, ldat["text"], true);
	}
	$("#extra_dat").val(JSON.stringify(full_dat));
}

export function set_intro(full_dat, intro, beldat) {
	let v = tparse.handle(beldat, full_dat, intro["text"], false);
	$("#intro").html(v) ;
}

export function set_task(full_dat, beldat) {
	let qtext = beldat["text"];
	let v = tparse.handle(beldat, full_dat, qtext, false);
	console.log(v);
}
