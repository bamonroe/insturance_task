import random
import re
from datetime import datetime
from pathlib import Path
import yaml

# A function to get the nth key in a dictionary
# Credit: https://stackoverflow.com/a/44687752
def get_nth_key(d, n = 0):
    if n < 0:
        n += len(dictionary)
    for i, key in enumerate(d.keys()):
        if i == n:
            return key
    raise IndexError("Dictionary index out of range")

# The App name is given by the name of the directory for this app
def get_this_path():
    p = Path(__file__).absolute().parent.name
    return(p)

def find_files(dir_name, glob_pattern, tname):
    # Config files can be in the local app folder
    local_data = Path(tname, "configs", dir_name).glob(glob_pattern)
    local_data = {fn.stem : fn for fn in local_data}

    # Or in the project "config" directory
    project_data = Path("configs", tname, dir_name).glob(glob_pattern)
    project_data = {fn.stem : fn for fn in project_data}

    # The project files overwrite the local files
    data = {**local_data, **project_data}
    return data

# To read in non-csv files
def read_in_file(fname):
    with open(fname, "r") as fp:
        out = fp.read()
    return out

def read_yaml(fname):
    with open(fname, "r") as stream:
        out = yaml.load(stream, Loader = yaml.CLoader)
    return out

def set_default_vals(po, tname):
    pvars = po.participant.vars
    svars = po.session.vars

    # Get the general config file for the participant
    if tname + "_general_dat" not in pvars:
        if tname not in pvars:
            print("'" + tname + "' not in the participant vars, using default")
            config = svars[tname + "_general"]["default"]
        else:
            config = svars[tname + "_general"][pvars[tname]]
    else:
        config = po.participant.vars[tname + "_general_dat"]

    # Make sure some defaults are in place
    defaults = {
        "task_name"      : "Task",
        "lottery_config" : "default",
        "task_config"    : "default",
        "overview"       : "default",
        "video_url"      : "https://www.youtube.com/embed/dQw4w9WgXcQ",
        "extra_dat"      : {},
    }

    for key in defaults:
        if key not in config:
            print("'" + key + "' not in the config, using default")
            config[key] = defaults[key]

    # Set the general config data
    po.participant.vars[tname + "_general_dat"] = config
    # Get the task
    lot_pairs = svars[tname + "_lotteries"][config["lottery_config"]]
    # Get the task
    dat = svars[tname + "_tasks"][config["task_config"]]

    for lotid in dat:
        # Get the options for this task
        options = dat[lotid]["options"]
        # Get the lotteries that are requested
        lots = [lot_pairs[opt] for opt in options]
        # Add them in place in the dat
        dat[lotid]["options"] = lots

    # Set the data for the participant, and the number of rounds
    po.participant.vars[tname + "_dat"] = dat
    po.participant.vars[tname + "_num_rounds"] = len(dat)
    # Get the text for the participant's overview page
    overview = svars[tname + "_overview"][config["overview"]]
    # Set the overview data
    po.participant.vars[tname + "_overview_dat"] = overview
    # Set the URL to the instructions video for the participant
    po.participant.vars[tname + "_video_url"] = config["video_url"]

    svars[tname + '_final_fn'] = {
        "get_question_results" : get_question_results,
    }

def sorted_nicely(l):
    """ Sort the given iterable in the way that humans expect."""
    convert = lambda text: int(text) if text.isdigit() else text
    alphanum_key = lambda key: [ convert(c) for c in re.split('([0-9]+)', key) ]
    return sorted(l, key = alphanum_key)

def get_beldat(page_obj, tname):
    # Get belief rows already used
    bgid = page_obj.participant.vars[tname + "_round_data"]
    # If we've stored data for the round return it
    if page_obj.round_number == len(bgid):
        return bgid[-1]

    # Get already used gids
    used_gids = [str(bq["gid"]) for bq in bgid]

    # Get the data from the participant var
    dat = page_obj.participant.vars[tname + "_dat"]

    # The unique gids in the data
    unique_gids = [*dat]

    # Find rows that haven't been used so far
    rand_group = [str(i) for i in unique_gids if str(i) not in used_gids]

    # Select one of them at random
    #group_choice = random.choice(rand_group)

    # Select them in order
    gid_choice = rand_group[0]

    # Get qid data for this gid
    gdat = dat[gid_choice]

    # The unique qids in for this gid
    unique_qids = [*gdat]
    # Select one of them at random
    qid_choice = random.choice(unique_qids)

    # The data for this round
    rdat = gdat[qid_choice]

    bin_labels = [str(bin["main"]) for bin in rdat["labels"]]
    alt_labels = [str(bin["alt"])  for bin in rdat["labels"]]

    # If bin_button is empty, don't show the button to toggle alt labels
    bin_button = rdat["main_button"] if "main_button" in rdat else ""
    alt_button = rdat["alt_button"] if "alt_button" in rdat else ""

    pay_by      = rdat["pay_by"]
    pay_verify = rdat["pay_verify"]

    rdat["qid"]            = qid_choice
    rdat["gid"]            = gid_choice
    rdat["tokens"]         = int(rdat["tokens"])
    rdat["alpha"]          = float(rdat["alpha"])
    rdat["delta"]          = float(rdat["beta"])
    rdat["currency"]       = page_obj.participant.vars["money_sym"]
    rdat["text"]           = str(rdat["text"])
    rdat["alt_text"]       = str(rdat["alt_text"]) if "alt_text" in rdat else ""
    rdat["bin_button"]     = bin_button
    rdat["alt_button"]     = alt_button
    rdat["pay_by"]         = pay_by
    rdat["pay_verify"]     = pay_verify
    rdat["bin_labels"]     = bin_labels
    rdat["alt_labels"]     = alt_labels
    rdat["num_bins"]       = len(bin_labels)
    rdat["gen_config"]     = page_obj.participant.vars[tname + "_general_dat"]
    rdat["binary_lottery"] = rdat["binary_lottery"] if "binary_lottery" in rdat else False

    # Store this data in the round data
    page_obj.participant.vars[tname + "_round_data"].append(rdat)
    return(rdat)

def final_payment_text(page_obj, fpay, tname):
    task_name = page_obj.participant.vars[tname + "_general_dat"]["task_name"]
    msg = "The final payment amount for this task has not been determined yet."
    return task_name + ": " + msg

def source_for_page(htname):
    # Needed to source for page
    source = """
    <link rel="stylesheet" href="/static/{0}/main.css"/>
    <script type='module'>
        import {{multi_lot_ns}} from '/static/{0}/main.js';
        window.htname = "{0}";
        window.{0} = multi_lot_ns;
    </script>
    """.format(htname)
    return source


def qsr(choices, alpha, beta):
    total_tokens = sum(choices)
    report = [i / total_tokens for i in choices]
    rsq = [pow(i, 2) for i in report]
    srsq = sum(rsq)

    outcomes = [2 * r - srsq for r in report]
    outcomes = [alpha + beta * r for r in outcomes]

    return(outcomes)

def get_question_results(player, tname):
    # A few naming shortcuts
    svars    = player.session.vars
    pvars    = player.participant.vars

    # If we've done this just move along
    if tname + "_done_paying" in pvars:
        return(None)

    # Get the time variables for the participant
    end_time   = pvars["end_time"]
    sub_tz     = pvars["sub_tz"]

    # Get the time in the participant's time zone
    time_now = datetime.now(sub_tz)

    # Make sure to run only after the end of the study
    if time_now < end_time:
        return(None)

    fpay  = pvars[tname + "_final_payment"]
    fpage = pvars[tname + "_final_page"]

    beldat     = fpage["results"]["beldat"]
    res_config = beldat["gen_config"]["results_config"]
    choices    = fpage["results"]["pay_choices"]

    # Get the qid for payment
    pay_gid = fpay['gid']
    pay_qid = fpay['qid']

    # Configs for the results of beliefs questions
    results_configs = find_files("results", "*.yml", tname)
    results_configs = {key : read_yaml(results_configs[key]) for key in results_configs}

    if res_config not in results_configs:
        return(None)

    # This is the bin for payment
    pay_res = results_configs[res_config][pay_gid[0]][pay_qid[0]]

    # This is the QSR outcome
    outcomes = qsr(choices, beldat["alpha"], beldat["beta"])

    binlot = beldat["binary_lottery"]
    if binlot:
        pay_prob   = beldat["pay_prob"]
        high_prize = beldat["high_prize"]
        low_prize  = beldat["low_prize"]
        pay_bin = outcomes[pay_res]
        prize = high_prize if pay_bin > pay_prob else low_prize
    else:
        prize = outcomes[pay_res]

    # Put the payment info in beldat so it can be used on the final payment page
    beldat["correct_answer"] = pay_res
    beldat["prize_payout"] = prize

    # Update the convienience place for paying subjects
    fpay["amounts"] = [prize]
    # Updat the text to show subjects on the front page
    fpage["pay_text"] = fpage["task_name"] + ":\tYou will be paid " + str(fpay["currency"]) + str(fpay["amounts"][0]) + "."

    # Mark that payment has been done already
    pvars[tname + "_done_paying"] = True
    pvars["select_view"] = tname

    return(player.id_in_group)

