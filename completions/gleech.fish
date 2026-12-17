# Fish completion for Gleech CLI
# Enable for current session:
#   gleech completion fish | source
# Or install permanently:
#   gleech completion fish > ~/.config/fish/completions/gleech.fish

function __gleech_algos
  if not set -q __gleech_cached_algos
    set -g __gleech_cached_algos (gleech --complete-algos 2>/dev/null)
  end
  printf '%s\n' $__gleech_cached_algos
end

function __gleech_selected_algo
  set -l tokens (commandline -opc)
  set -l algos (__gleech_algos)
  if test (count $tokens) -ge 2
    if contains -- $tokens[2] $algos
      echo $tokens[2]
      return 0
    end
  end
  if test (count $tokens) -ge 4
    if contains -- $tokens[4] $algos
      echo $tokens[4]
      return 0
    end
  end
  return 1
end

function __gleech_algo_params
  set -l algo (__gleech_selected_algo)
  if test -n "$algo"
    gleech --complete-params "$algo" 2>/dev/null
  end
end

function __gleech_needs_top_level
  set -l tokens (commandline -opc)
  test (count $tokens) -eq 1
end

function __gleech_using_cmd
  set -l tokens (commandline -opc)
  test (count $tokens) -ge 2; and test "$tokens[2]" = "$argv[1]"
end

# Global options
complete -c gleech -s v -l verbose -d "Enable verbose progress output"
complete -c gleech -s V -l version -d "Show version number"
complete -c gleech -s h -l help -d "Show help message"

# Top-level commands
complete -c gleech -f -n "__gleech_needs_top_level" -a "list" -d "List all available algorithms"
complete -c gleech -f -n "__gleech_needs_top_level" -a "info" -d "Show details and parameters for an algorithm"
complete -c gleech -f -n "__gleech_needs_top_level" -a "completion" -d "Print shell completion script (bash or fish)"
complete -c gleech -f -n "__gleech_needs_top_level" -a "glitch" -d "Legacy glitch command"
complete -c gleech -f -n "__gleech_needs_top_level" -a "help" -d "Show help message"

# First-position algorithms (keeps file completion active for `gleech <in> <out>`)
complete -c gleech -n "__gleech_needs_top_level" -a "(__gleech_algos)" -d "Glitch algorithm"

# Subcommand arguments
complete -c gleech -f -n "__gleech_using_cmd info" -a "(__gleech_algos)" -d "Algorithm"
complete -c gleech -f -n "__gleech_using_cmd completion" -a "bash fish" -d "Shell"

# Legacy 3rd-arg algorithm completion (`gleech <in> <out> [algo]` / `gleech glitch <in> <out> [algo]`)
complete -c gleech -n "set -l t (commandline -opc); test (count \$t) -eq 3; and not contains -- \$t[2] list info completion help (__gleech_algos)" -a "(__gleech_algos)" -d "Glitch algorithm"

# Dynamic per-algorithm `--param=val` completion
complete -c gleech -f -n "__gleech_selected_algo >/dev/null" -a "(__gleech_algo_params)" -d "Algorithm parameter"
