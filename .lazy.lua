-- Project-local Neovim config. lazy.nvim loads this `.lazy.lua` from the
-- current directory (`local_spec = true`), so it applies when editing this repo.

return {
  {
    "AstroNvim/astrolsp",
    ---@type AstroLSPOpts
    opts = {
      autocmds = {
        oxlint_fix_all = {
          cond = function(client, _)
            return client.name == "oxlint"
          end,
          {
            event = "BufWritePre",
            desc = "Fix all Oxlint problems on save",
            command = "LspOxlintFixAll",
          },
        },
      },
    },
  },
}
