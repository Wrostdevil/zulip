import Handlebars from "handlebars/runtime.js";
import {$} from "jquery";

import render_settings_admin_realm_domains_list from "../templates/settings/admin_realm_domains_list.hbs";
import render_realm_domains_modal from "../templates/settings/realm_domains_modal.hbs";

import * as banners from "./banners.ts";
import * as channel from "./channel.ts";
import * as dialog_widget from "./dialog_widget.ts";
import {$t, $t_html} from "./i18n.ts";
import {realm} from "./state_data.ts";
import * as util from "./util.ts";

type RealmDomain = {
    domain: string;
    allow_subdomains: boolean;
};

export function populate_realm_domains_table(realm_domains: RealmDomain[]): void {
    // Don't populate the table if the realm domains modal isn't open.
    if ($("#realm_domains_modal").length === 0) {
        return;
    }

    const $realm_domains_table_body = $("#realm_domains_table tbody").expectOne();
    $realm_domains_table_body.find("tr").remove();

    for (const realm_domain of realm_domains) {
        $realm_domains_table_body.append(
            $(render_settings_admin_realm_domains_list({realm_domain})),
        );
    }
}

const STATUS_BANNER_TIMEOUT_MS = 3500;

function show_status_banner(
    intent: "success" | "danger",
    label: string | Handlebars.SafeString,
): void {
    banners.open_and_close(
        {
            intent,
            label,
            buttons: [],
            close_button: false,
        },
        $(".realm_domains_info"),
        STATUS_BANNER_TIMEOUT_MS,
    );
}

function show_error_banner(xhr: JQuery.jqXHR): void {
    const error_message = channel.xhr_error_message($t_html({defaultMessage: "Failed"}), xhr);
    show_status_banner("danger", new Handlebars.SafeString(error_message));
}

export function setup_realm_domains_modal_handlers(): void {
    $("#realm_domains_table").on("click", ".delete_realm_domain", function () {
        const domain = $(this).parents("tr").find(".domain").text();
        const url = "/json/realm/domains/" + domain;

        void channel.del({
            url,
            success() {
                show_status_banner("success", $t({defaultMessage: "Deleted successfully!"}));
            },
            error(xhr) {
                show_error_banner(xhr);
            },
        });
    });

    $("#realm_domains_table").on(
        "change",
        "input.allow-subdomains",
        function (this: HTMLInputElement, e) {
            e.stopPropagation();
            const domain = $(this).parents("tr").find(".domain").text();
            const allow_subdomains = this.checked;
            const url = "/json/realm/domains/" + domain;
            const data = {
                allow_subdomains: JSON.stringify(allow_subdomains),
            };

            void channel.patch({
                url,
                data,
                success() {
                    if (allow_subdomains) {
                        show_status_banner(
                            "success",
                            $t(
                                {
                                    defaultMessage:
                                        "Update successful: Subdomains allowed for {domain}",
                                },
                                {domain},
                            ),
                        );
                    } else {
                        show_status_banner(
                            "success",
                            $t(
                                {
                                    defaultMessage:
                                        "Update successful: Subdomains no longer allowed for {domain}",
                                },
                                {domain},
                            ),
                        );
                    }
                },
                error(xhr) {
                    show_error_banner(xhr);
                },
            });
        },
    );

    $("#submit-add-realm-domain").on("click", () => {
        const $widget = $("#add-realm-domain-widget");
        const domain = $widget.find(".new-realm-domain").val();
        const allow_subdomains = util.the(
            $widget.find<HTMLInputElement>("input.new-realm-domain-allow-subdomains"),
        ).checked;
        const data = {
            domain,
            allow_subdomains: JSON.stringify(allow_subdomains),
        };

        void channel.post({
            url: "/json/realm/domains",
            data,
            success() {
                $("#add-realm-domain-widget .new-realm-domain").val("");
                $("#add-realm-domain-widget .new-realm-domain-allow-subdomains").prop(
                    "checked",
                    false,
                );
                show_status_banner("success", $t({defaultMessage: "Added successfully!"}));
            },
            error(xhr) {
                show_error_banner(xhr);
            },
        });
    });
}

export function show_realm_domains_modal(): void {
    const realm_domains_table_body = render_realm_domains_modal();

    dialog_widget.launch({
        modal_title_html: $t_html({defaultMessage: "Allowed domains"}),
        modal_content_html: realm_domains_table_body,
        modal_submit_button_text: $t({defaultMessage: "Close"}),
        id: "realm_domains_modal",
        on_click() {
            // This modal has no submit button.
        },
        close_on_submit: true,
        focus_submit_on_open: true,
        single_footer_button: true,
        post_render() {
            setup_realm_domains_modal_handlers();
            populate_realm_domains_table(realm.realm_domains);
        },
    });
}
