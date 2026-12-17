# Bash completion for Gleech CLI
# Enable for current shell:
#   source <(gleech completion bash)
# Or install to bash-completion directory:
#   gleech completion bash > ~/.local/share/bash-completion/completions/gleech

_gleech_cached_algos=""

_gleech_get_algos() {
  if [[ -z "$_gleech_cached_algos" ]]; then
    _gleech_cached_algos="$(gleech --complete-algos 2>/dev/null | tr '\n' ' ')"
  fi
  printf '%s' "$_gleech_cached_algos"
}

_gleech_completions() {
  local cur prev cmd algos
  cur="${COMP_WORDS[COMP_CWORD]}"
  prev=""
  if (( COMP_CWORD > 0 )); then
    prev="${COMP_WORDS[COMP_CWORD - 1]}"
  fi

  local commands="list info completion glitch help"
  local flags="-v --verbose -V --version -h --help"

  # Handle `gleech info <algo>`
  if [[ "${COMP_WORDS[1]:-}" == "info" ]]; then
    if (( COMP_CWORD == 2 )); then
      algos="$(_gleech_get_algos)"
      COMPREPLY=( $(compgen -W "$algos" -- "$cur") )
    fi
    return 0
  fi

  # Handle `gleech completion <bash|fish>`
  if [[ "${COMP_WORDS[1]:-}" == "completion" ]]; then
    if (( COMP_CWORD == 2 )); then
      COMPREPLY=( $(compgen -W "bash fish" -- "$cur") )
    fi
    return 0
  fi

  # First argument: command, flag, algorithm, or input image path (default completion)
  if (( COMP_CWORD == 1 )); then
    if [[ "$cur" == -* ]]; then
      COMPREPLY=( $(compgen -W "$flags" -- "$cur") )
      return 0
    fi
    algos="$(_gleech_get_algos)"
    COMPREPLY=( $(compgen -W "$commands $algos" -- "$cur") )
    return 0
  fi

  # Detect selected algorithm (either word 1 or word 3 in `<in> <out> <algo>` / `glitch <in> <out> <algo>`)
  local selected_algo=""
  local w1="${COMP_WORDS[1]:-}"
  algos="$(_gleech_get_algos)"

  if [[ " $algos " == *" $w1 "* ]]; then
    selected_algo="$w1"
  elif [[ "$w1" == "glitch" ]] && (( COMP_CWORD >= 4 )) && [[ " $algos " == *" ${COMP_WORDS[3]:-} "* ]]; then
    selected_algo="${COMP_WORDS[3]}"
  elif (( COMP_CWORD >= 4 )) && [[ " $algos " == *" ${COMP_WORDS[3]:-} "* ]]; then
    selected_algo="${COMP_WORDS[3]}"
  elif [[ "$w1" == "glitch" ]] && (( COMP_CWORD == 3 )); then
    COMPREPLY=( $(compgen -W "$algos" -- "$cur") )
    return 0
  fi

  # Complete flags and per-algorithm `--param=val` options
  # Handle Bash's default '=' wordbreak: `--param=<Tab>` or `--param=val<Tab>`
  if [[ "$cur" == "=" && "$prev" == --* ]] || [[ "$prev" == "=" && COMP_CWORD -ge 2 && "${COMP_WORDS[COMP_CWORD - 2]}" == --* ]]; then
    if [[ -n "$selected_algo" ]]; then
      local key_flag val_prefix=""
      if [[ "$cur" == "=" ]]; then
        key_flag="$prev"
      else
        key_flag="${COMP_WORDS[COMP_CWORD - 2]}"
        val_prefix="$cur"
      fi
      local vals
      vals="$(gleech --complete-params "$selected_algo" 2>/dev/null | sed -n "s|^${key_flag}=||p" | tr '\n' ' ')"
      if [[ -n "$vals" ]]; then
        COMPREPLY=( $(compgen -W "$vals" -- "$val_prefix") )
      fi
    fi
    return 0
  fi

  if [[ "$cur" == -* ]]; then
    local param_opts=""
    if [[ -n "$selected_algo" ]]; then
      param_opts="$(gleech --complete-params "$selected_algo" 2>/dev/null | tr '\n' ' ')"
    fi
    COMPREPLY=( $(compgen -W "$flags $param_opts" -- "$cur") )
    if [[ ${#COMPREPLY[@]} -eq 1 && "${COMPREPLY[0]}" == *= ]]; then
      type compopt >/dev/null 2>&1 && compopt -o nospace
    fi
    return 0
  fi

  # Legacy `gleech <input> <output> [algorithm]` 3rd arg can also be an algorithm
  if [[ -z "$selected_algo" && "$w1" != "list" && "$w1" != "help" ]] && (( COMP_CWORD == 3 )); then
    COMPREPLY=( $(compgen -W "$algos" -- "$cur") )
    return 0
  fi

  return 0
}

complete -o default -F _gleech_completions gleech
