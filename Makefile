PYTHON ?= python3

VENV ?= .venv


.PHONY: venv-create
venv-create:
	@"$(PYTHON)" -m venv "$(VENV)"
	@"$(VENV)/bin/python" -m pip install -r require/install.txt
