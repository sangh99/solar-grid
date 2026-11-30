{ pkgs, ... }:
{
  languages.javascript.enable = true;
  languages.typescript.enable = true;

  # Language servers + debug adapters for the omp coding agent.
  packages = with pkgs; [
    typescript-language-server
    vscode-langservers-extracted
  ];
}
