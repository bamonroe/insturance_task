import {tparse} from './submodules/logic_sub/main.js';

// Making a top level namespace for beliefs
export let insurance_ns = new function() {

// Number of unallocated tokens
let unallocated = 0;
let is_binlot = false;

// Log timestamps of decision events
let startTime = -1;
let event = function(id, ms_offset) {
	this.id = id;
	this.ms_offset = ms_offset;
}
let events = [];
// Function to capture the current time in milliseconds from start time
let log_event = function(evt) {
	if (evt.toUpperCase() == "START") {
		startTime = Date.now();
		events.push({"id": "AbsoluteStartTime", "ms_posix": startTime});
	}
	let offset = Date.now() - startTime;
	events.push(new event(evt, offset));
	$("#timeStamps").val(JSON.stringify(events));
}


// Add an s if there are more than 1 tokens in a bin
let pluralizer = function(x) {
	return (x == 1 ? "" : "s")
}

// Fit the slider underneath the bars
let fix_slider_position = function() {
	let cw = $(".cell_val").width();
	let ch = $(".cell_val").height();
	let sh = $(".slider").height();
	let num_bins = beliefs_ns.beldat["num_bins"];

	let sw = .9 * ch;
	$(".slider").css("width", sw + "px");
	
	// Need to accommodate the bottom offset
	sh = parseFloat(sh)
	sw = parseFloat(sw)

	// Where to place the sliders
	let sb = sw / 2;
	sb -= 0.1 * sb
	let ml = -sb - (sh / sw) + cw / 2 - sh/2;

	// Set the bottom based on the width
	$(".slider").css("bottom", sb + "px")
	for (let i = 1 ; i <= num_bins; i++ ) {
		$("#bin" + i).css("left", ml + "px");
	}
}

// Submit the form or give message
let submit_click = function() {
	if (unallocated == 0) {
		$("#submit_button").prop("type", "");
	}
}

this.submit_click = function () {
	log_event('submit');
}

// The reaction function for when a slider is moved
let set_token_allocations = function(bin, beldat) {
	let this_bin  = Number($("#bin" + bin).val());

	let other_bin = Number(other_bin_tokens(bin));
	let amt = [];
	let max_earnings = beldat["alpha"] + beldat["delta"];
	let tokens   = beldat["tokens"];
	let currency1 = is_binlot ? '' : beldat["currency"];
	let currency2 = is_binlot ? '% chance ' : '';

	// If "two_bin_trade"  is turned on, we set the slider and number of tokens
	// allocated to the other bin
	if ((unallocated == 0) & (beldat["num_bins"] == 2) & (beldat["gen_config"]["two_bin_trade"])) {
		let obin = bin == 1 ? 2 : 1;
		other_bin = tokens - this_bin;
		$("#bin" + obin).val(other_bin);
	} else if ((this_bin + other_bin) > tokens) {
		this_bin = tokens - other_bin;
		$("#bin" + bin).val(this_bin);
	}

	// bar_amt height needs to be in percentage
	let bar_amt_h = parseFloat($(".bar_amt").css("height"))
	let bar_div_h = parseFloat($("#bar_div").css("height"))
	let ratio = bar_amt_h / bar_div_h

	// Set the proper values for the other bins.
	for (let i = 1; i <= beldat["num_bins"] ; i++) {
		amt[i] = qsr(i);

		let bval = (100 * amt[i] / max_earnings) * (1 - ratio)
		let aval = currency1 + amt[i] + currency2

		$("#amt" + i).html(aval);
		$("#bar" + i).css("height", bval + "%");
		$("#bar_amt" + i).css("bottom", bval + "%");
		$("#bar_amt" + i).html(aval);
	}
	// The number of tokens allocated to this bin
	$("#prob" + bin).html(this_bin + " token" + pluralizer(this_bin));

	// If the "two_bin_trade" option is turned on, also set the other bin
	if ((beldat["num_bins"] == 2) & (beldat["gen_config"]["two_bin_trade"])) {
		let obin = bin == 1 ? 2 : 1;
		$("#prob" + obin).html(other_bin + " token" + pluralizer(other_bin));
	}

	// The number of unallocated tokens
	unallocated = tokens - this_bin - other_bin;
	if (unallocated == 0) {
		$("#submit_button").prop('disabled', false);
		$("#submit_message").html("&nbsp;");
	} else {
		$("#submit_button").prop('disabled', true);
		$("#submit_message").html("You must allocate all tokens.");
	}
	$("#unallocated").html(unallocated);
}

// Function to set axis ticks
let axis_stuff = function(beldat) {
	$("#axis_div").css("height", "100%");

	// bar height is adjusted based to deal with the text vals
	let bar_amt_h = parseFloat($(".bar_amt").css("height"));
	let bar_div_h = parseFloat($("#bar_div").css("height"));

	// The % of space that is taken up by the amounts over the bars
	let amt_text_vspace = bar_amt_h / (bar_div_h);

	// The axis will start at alpha minus delta
	let minval = beldat["alpha"] - beldat["delta"];
	let maxval = beldat["alpha"] + beldat["delta"];

	// Fill the html
	let inhtml = "<div class='axis_tick' style='";
	let this_html = "";

	// The number of ticks MINUS ONE. The ticks above the minimum
	let num_ticks = 4;
	let currency1 = is_binlot ? '' : beldat['currency'];
	let currency2 = is_binlot ? '%' : '';

	for (let i = 0; i < num_ticks + 1 ; i++) {
		let real_percent = (i * 100 / num_ticks);
		let bottom = (real_percent - 5) * (1 - amt_text_vspace);
		// Add 2 percent for the border of the big div and the white border on
		// the bars
		bottom += 2;

		// The actual amount on the axis
		let displayed = minval +  i * (maxval - minval) / num_ticks;

		displayed = currency1 + displayed + currency2;
		this_html += "<div class='axis_tick' style='";
		this_html += "bottom:" + bottom + "%;'>";
		this_html += displayed + "</div>\n";
	}
	// Set the ticks
	$("#axis_div").html(this_html);
}

let beliefs_add_content = function(num_bins, tokens, divid, results = 0, show_submit = 1) {
	let currency = beliefs_ns.beliefs_dat["currency"];
	let beldat = beliefs_ns.beldat;

	let inhtml = ""
	if (results == 1) {
		inhtml += "<div id=\"results_text\">\n";
		inhtml += "<span id=\"decision\">Question <span id=\"pay_round\"></span> was randomly selected for payment.</span><br>\n";
		inhtml += "Your token allocation is displayed below.<br\>\n";

		// Text telling subject when they will be paid
		inhtml += beldat["pay_by"] + "<br>\n";
		// Text telling subject how they will be paid
		inhtml += beldat["pay_verify"] + "<br>\n";

		if (is_binlot) {
			console.log(beldat);
			// Text telling subject the random number for the lottery
			inhtml += "The number " + beldat["pay_prob"] + "% was randomly selected to determine whether you earn " + beldat["currency"] + beldat["high_prize"] + " or " + beldat["currency"] + beldat["low_prize"] + ".";
			inhtml += "<br> You will be paid " + beldat["currency"] + beldat["high_prize"];
			inhtml += " <b>IF</b> the percentage corresponding to the slider with the correct answer is is greater than " + beldat["pay_prob"] + "%.<br>\n";
		}

		if ("correct_answer" in beldat) {
			let bin = beldat["correct_answer"] + 1;
			inhtml += " The correct answer was in the bin labelled \"" + beldat["bin_labels"][bin - 1] + "\", marked in blue below.<br>";
			inhtml += " Given your choice, you will be paid " + currency + beldat["prize_payout"] + ".";
		}

		if (show_submit == 1) {
			inhtml += "<br>\n";
			inhtml += "Click the Next button below to continue.<br>\n";
			inhtml += "<button class=\"btn btn-primary btn-large\" type=\"\" id=\"submit_button\">Next</button>\n";
		}

		inhtml += "<br>\n";
		inhtml += "</div>\n";
	}
	inhtml += "<div id=\"top_div\">\n";
	inhtml += "<div id=\"question_div\"></div>\n";
	inhtml += "<div id=\"chart_wapper\">\n";
	inhtml += "<div id=\"bar_div\">\n";
	inhtml += "<div id=\"axis_div\"></div>\n";

	for (let i = 1 ; i <= num_bins ; i++) {
		inhtml += "<div class=\"bar_amt\" id=\"bar_amt" + i + "\">0</div>\n";
		inhtml += "<div class=\"div_bar\" id=\"bar" + i + "\"> </div>\n";
	}
	inhtml += "</div>\n";
	inhtml += "</div>\n";
	inhtml += "<div id=\"label_div\">\n";
	for (let i = 1 ; i <= num_bins ; i++) {
		inhtml += "<div class=\"label_val\" id=\"label" + i + "\" ></div>\n";
	}
	inhtml += "</div>\n";
	inhtml += "<div id=\"unallocated\">" + tokens + "</div>\n";
	inhtml += "<div id=\"prob_div\">\n";
	for (let i = 1 ; i <= num_bins ; i++) {
		inhtml += "<div class=\"prob_val\" id=\"prob" + i + "\" ></div>\n";
	}
	inhtml += "</div>\n";
	inhtml += "<div id=\"amount_div\">\n";
	for (let i = 1 ; i <= num_bins ; i++) {
		inhtml += "<div class=\"amt_val\" id=\"amt" + i + "\" ></div>\n";
	}
	inhtml += "</div>\n";
	inhtml += "<div class=\"slider_div\">\n";
	for (let i = 1 ; i <= num_bins ; i++) {
		inhtml += "\t<div class=\"cell_val\" id=\"cell" + i + "\">\n";
		inhtml += "\t\t<input type=\"range\" name=\"bin" + i + "\" id=\"bin" + i + "\" class=\"form-control slider\" value=\"0\" min=\"0\" max=\"" + tokens + "\" required/>\n";
		inhtml += "\t</div>\n";
	}
	inhtml += "</div>\n";
	inhtml += "<!-- Field for the alternative labels -->\n";
	inhtml += "<input type=\"hidden\" name=\"labelset\" id=\"labelset\" value=0 class=\"form-control\" required />\n";
	inhtml += "<input type=\"hidden\" name=\"timeStamps\" id=\"timeStamps\" value=-1 class=\"form-control\" />\n";
	inhtml += "<div class=\"submit_div\">\n";
	inhtml += "<div id=\"submit_message\">&nbsp;</div>\n";
	inhtml += "<table id=\"submit_table\"><tr>\n";
	inhtml += "<td style=\"text-align:left;\">\n";
	if (beliefs_ns.beldat["bin_button"] != "") {
		inhtml += "<button class=\"btn btn-primary btn-large\" type=\"button\" id=\"alt_button\">Alternate Labels</button>\n";
	}
	inhtml += "</td>\n";
	inhtml += "<td style=\"text-align:right;\">\n";
	// We don't show the submit button on the final page
	if (show_submit == 1 & results == 0) {
		let onclick = (results == 0 ? "onclick=\"" + htname + ".submit_click();\"" : "");
		inhtml += "<button class=\"btn btn-primary btn-large\" type=\"\" id=\"submit_button\" " + onclick + ">Submit</button>\n";
	}
	inhtml += "</td>\n";
	inhtml += "</tr></table>\n";
	inhtml += "</div>\n";
	inhtml += "</div>\n";
	$("#" + divid).html(inhtml);
}

this.mkview = function(beliefs_dat, bel_div, results = 0, show_submit = 1) {


	// Make this global to the namespace
	beliefs_ns.beliefs_dat = beliefs_dat;
	beliefs_ns.beldat = beliefs_dat["beldat"];
	beliefs_ns.tname  = beliefs_dat["tname"];
	beliefs_ns.htname = beliefs_dat["htname"];

	let hex_colors      = beliefs_dat["hex_colors"];
	let beldat          = beliefs_dat["beldat"];
	let full_dat        = beliefs_dat["full_dat"];
	let tokens          = beliefs_dat["tokens"];
	let currency        = beliefs_dat["currency"];
	let num_bins        = beldat["num_bins"];
	let labels_selected = 0;

	if (results == 1 & show_submit == 0) {
		liveSend({
			"tname": beliefs_ns.tname,
			"functions": ["get_question_results"],
		});
	}


	// Is this a binary lottery question
	is_binlot = beldat["binary_lottery"];

	// Set the initial number of unallocated tokens
	unallocated = tokens;

	// Add the actual stuff to the page
	beliefs_add_content(num_bins, tokens, bel_div, results, show_submit);

	// Fill in some elements from beliefs_dat
	$("#bar_div").css("border", "1px solid " + hex_colors[0]);
	$(".div_bar").css("background-color", hex_colors[0]);
	$("#round_number").html(beliefs_dat["round_number"]);
	$("#number_of_rounds").html(beliefs_dat["number_of_rounds"]);

	if (results == 1) {
		$("#pay_round").html(beliefs_dat["pay_round"]);
	}

	// First Setup, add the listener functions
	for (let i = 1 ; i <= num_bins; i++ ) {
		let p_left = 100 / num_bins;

		$("#cell" + i).css("bottom", ((i - 1) * 100) + "%");
		$("#cell" + i).css("left", ((i - 1) * p_left) + "%");
		$("#cell" + i).css("width", p_left + "%");

		$("#bar" + i).css("left", ((i - 1) * p_left) + "%");
		$("#bar" + i).css("width", p_left + "%");

		$("#bar_amt" + i).css("left", ((i - 1) * p_left) + "%");
		$("#bar_amt" + i).css("width", p_left + "%");

		$("#amt" + i).css("left", ((i - 1) * p_left) + "%");
		$("#amt" + i).css("width", p_left + "%");
		$("#amt" + i).html(currency + qsr(i));

		$("#prob" + i).css("left", ((i - 1) * p_left) + "%");
		$("#prob" + i).css("width", p_left + "%");
		$("#prob" + i).html(0);

		$("#label" + i).css("left", ((i - 1) * p_left) + "%");
		$("#label" + i).css("width", (p_left - 1) + "%");
		$("#label" + i).css("line-height", "110%");
		$("#label" + i).html(beldat["bin_labels"][i - 1]);

		if (results == 1) {
			$("#bin" + i).val(beliefs_dat["pay_choices"][i - 1]);
		}

		set_token_allocations(i, beldat)
		$("#bin" + i).on("input change", function() {
			if (results == 1) {
				$("#bin" + i).val(beliefs_dat["pay_choices"][i - 1]);
			} else {
				set_token_allocations(i, beldat)
			}
		});

		// Log beginning of a slider move
		$("#bin" + i).on("mousedown touchstart", function() {
			log_event('b' + i + '_start_' + 't' + $("#bin" + i).val());
		});

		// Log ending of a slider move
		$("#bin" + i).on("mouseup touchend", function() {
			log_event('b' + i + '_stop_' + 't' + $("#bin" + i).val());
		});
	}

	// listener to log a/href clicks
	$(document).on("click", "a", function(){
		log_event($(this).prop('outerHTML'));
	});

	// Fill the button label based on the label selected initially
	let button_text = (labels_selected == 0 ? beldat["bin_button"] : beldat["alt_button"]);
	$("#alt_button").html(button_text); 

	// Fill question text based on the label selected initially
	let question_text = (labels_selected == 0 ? beldat["text"] : beldat["alt_text"]);
	question_text = tparse.handle(beldat, full_dat, question_text, false);
	$("#question_div").html(question_text);

	// Make sure the alternative labels button flips the labels
	$("#alt_button").on("click", function() {

		log_event($("#alt_button").html());

		labels_selected = (labels_selected == 0 ? 1 : 0)

		// Fill the button label based on the labels selected
		let button_text = (labels_selected == 0 ? beldat["bin_button"] : beldat["alt_button"]);
		$("#alt_button").html(button_text);
		// Fill question text based on the label selected
		let question_text = (labels_selected == 0 ? beldat["text"] : beldat["alt_text"]);
		question_text = tparse.handle(beldat, full_dat, question_text, false);
		$("#question_div").html(question_text);

		for (let i = 1 ; i <= num_bins; i++ ) {
			let inhtml = (labels_selected == 0 ? beldat["bin_labels"][i - 1] : beldat["alt_labels"][i - 1]);
			$("#label" + i).html(inhtml);
		}
		// Set the Field value
		$("#labelset").val(labels_selected);
	});

	// Set the correct slider position
	$(document).ready(fix_slider_position)
	$(window).resize(fix_slider_position)
	// Set the axis ticks
	axis_stuff(beldat);

	// Some final things to get right
	// If it is a binary_lottery proceedure task, we don't want to show "pay"
	if (is_binlot) {
		$('.amt_val').addClass('amt_val_blp').removeClass('amt_val');
	}

	if ("correct_answer" in beldat) {
		let bin = beldat["correct_answer"] + 1;
		let color = "blue";
		$("#bar_amt" + bin).css({
				"border": "3px solid " + color,
				"border-bottom" : "none",
			});
		$("#bar" + bin).css({
				"border": "3px solid " + color,
				"border-top" : "none",
			});
	}

	log_event("Start");
}

}
