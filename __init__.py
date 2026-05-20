from otree.api import *

from .helpers import set_default_vals, get_beldat, final_payment_text, source_for_page, get_question_results, get_this_path, find_files, read_in_file, read_yaml, get_nth_key

from pathlib import Path
import string
import random
import hashlib
import os
import json
from subprocess import call

author = 'Brian Albert Monroe'

doc = """
Beliefs Task
"""

def creating_session(subsession):
    # The survey files are loaded from config directories
    # These files contain all the questions and their options

    # Configs can be stored in the config folder for this app, which will
    # always include a default configuration, or configs can be stored in a
    # config folder in the main project. The "global" configs from the main
    # project overwrite local configs with the same name.

    # Only ever need to do this once
    if subsession.round_number == 1:
        # The name of the app
        tname = Constants.app_name

        # Configs for the task are stored in a "task" directory
        lottery_configs = find_files("lottery_sets", "*.yml", tname)
        lottery_configs = {key : read_yaml(lottery_configs[key]) for key in lottery_configs}

        # Configs for the task are stored in a "task" directory
        task_configs = find_files("task", "*.yml", tname)
        task_configs = {key : read_yaml(task_configs[key]) for key in task_configs}

        # Configs for the overview page are stored in a "overview" directory
        overview_configs = find_files("overview", "*.html", tname)
        overview_configs = {key : read_in_file(overview_configs[key]) for key in overview_configs}

        # The config for general options is stored as the "mail.yml" file
        general_configs = find_files("general", "*.yml", tname)
        general_configs = {key : read_yaml(general_configs[key]) for key in general_configs}

        # The config round specific intro files
        intro_configs = find_files("intro", "*.yml", tname)
        intro_configs = {key : read_yaml(intro_configs[key]) for key in intro_configs}

        # Store all of these in session variables to be called later.
        subsession.session.vars[tname + "_lotteries"]  = lottery_configs
        subsession.session.vars[tname + "_tasks"]      = task_configs
        subsession.session.vars[tname + "_overview"]   = overview_configs
        subsession.session.vars[tname + "_general"]    = general_configs
        subsession.session.vars[tname + "_intro"]      = intro_configs
        subsession.session.vars[tname + "_hex_colors"] = ["#F8766D", "#A3A500", "#00BF7D", "#00B0F6" "#E76BF3"]

        # Create a symlink for the local static files
        static_path = Path(get_this_path()).joinpath(Path("static"))
        from_path = static_path.joinpath(Path("multi_lot")).absolute()
        to_path = static_path.joinpath(Path(Constants.htname)).absolute()
        try:
            os.unlink(to_path)
        except:
            pass
        os.symlink(from_path, to_path)

        # Get NPM modules if a package.json file is present
        if from_path.joinpath("package.json").exists():
            os.chdir(from_path)
            call(["npm", "install"])


class Constants(BaseConstants):
    name_in_url = ''.join(random.choice(string.ascii_lowercase + string.digits) for _ in range(8))
    num_rounds = 20
    players_per_group = None
    app_name = get_this_path()
    htname = "n" + hashlib.md5(app_name.encode('utf-8')).hexdigest()

    # Colors picked with a good pallete
    hex_colors = ["#F8766D", "#A3A500", "#00BF7D", "#00B0F6" "#E76BF3"]

class Subsession(BaseSubsession):
    pass

class Group(BaseGroup):
    pass

class Player(BasePlayer):
    qid      = models.StringField()
    choice = models.StringField()

    pay_qid  = models.StringField()
    final_payment = models.StringField()

    # This is to store optional JSON data that might be filled by some deep
    # options.
    extra_dat = models.StringField()
    timeStamps = models.StringField()

class Setup(Page):
    @staticmethod
    def is_displayed(player):
        set_default_vals(player, Constants.app_name)

        tname = Constants.app_name
        rnum = player.round_number
        # Randomize the data if we're in the first round
        if rnum == 1 and tname + "_is_set" not in player.participant.vars:
            player.participant.vars[tname + "_is_set"] = True
            # Record the choices for every round here
            player.participant.vars[tname + "_choice"] = []
            # Record the data for each choice
            player.participant.vars[tname + "_round_data"] = []
            # Make a full_dat variable containing the data that has already come in
            player.participant.vars[tname + "_full_dat"] = {}

        return False

class Instructions(Page):
    form_model  = "player"

    @staticmethod
    def is_displayed(player):
        return player.round_number == 1

    @staticmethod
    def get_form_fields(player):
        return ["extra_dat"]

    @staticmethod
    def vars_for_template(player):
        tname = Constants.app_name
        return {
            "gen_config": player.participant.vars[tname + "_general_dat"],
            "full_dat":   {},
            "video_url" : player.participant.vars[tname + "_video_url"],
        }

    @staticmethod
    def before_next_page(player, timeout_happened):
        tname = Constants.app_name
        player.participant.vars[tname + "_full_dat"] = json.loads(player.extra_dat)

class Overview(Page):
    @staticmethod
    def vars_for_template(player):
        tname = Constants.app_name
        return {
                "gen_config" : player.participant.vars[tname + "_general_dat"],
                "overview"   : [player.participant.vars[tname + "_overview_dat"]],
                }
    @staticmethod
    def is_displayed(player):
        return player.round_number == 1

class TaskPage(Page):
    form_model  = "player"

    @staticmethod
    def get_form_fields(player):
        form_fields = ["qid", "choice", "extra_dat", "timeStamps"]
        return(form_fields)

    @staticmethod
    def vars_for_template(player):
        tname = Constants.app_name
        htname = Constants.htname
        pvars  = player.participant.vars

        gen_config =  pvars[tname + "_general_dat"]

        # Get the lottery data
        dat  = pvars[tname + "_dat"]
        qid  = get_nth_key(dat, player.round_number - 1)
        pair = dat[qid]

        # Save the qid chosen to the data
        setattr(player, "qid", str(qid))

        fdat = {"round_number"     : player.round_number,
                "number_of_rounds" : player.participant.vars[tname + "_num_rounds"],
                "hex_colors"       : player.session.vars[tname + "_hex_colors"],
                "pair"             : pair,
                "htname"           : htname,
                "tname"            : tname,
                "gen_config"       : gen_config,
               }

        return {
            "fdat"      : fdat,
            "source"    : source_for_page(htname),
            "htname"    : htname,
            "video_url" : player.participant.vars[tname + "_video_url"],
        }

    @staticmethod
    def is_displayed(player):
        tname = Constants.app_name
        return player.round_number <= player.participant.vars[tname + "_num_rounds"]

    @staticmethod
    def before_next_page(player):
        tname = Constants.app_name
        # Get the choices made
        choice = getattr(player.player, "choice")
        # The lottery data for this row
        player.participant.vars[tname + "_choice"].append(choice)

class Results(Page):
    form_model  = "player"

    @staticmethod
    def is_displayed(player):
        tname = Constants.app_name
        # Only show this in the last round
        return player.round_number == player.participant.vars[tname + "_num_rounds"]

page_sequence = [
    Setup,
    Instructions,
    Overview,
    TaskPage,
    Results,
]
