"use strict";

const assert = require("node:assert/strict");

const Handlebars = require("handlebars/runtime");

const {mock_esm, zrequire} = require("./lib/namespace.cjs");
const {run_test, noop} = require("./lib/test.cjs");
const {$} = require("./lib/zjquery.cjs");

const banners = mock_esm("../src/banners");
const channel = mock_esm("../src/channel");

const settings_realm_domains = zrequire("settings_realm_domains");

function capture_banner_calls(override) {
    const calls = [];
    override(banners, "open_and_close", (banner, $container, remove_after) => {
        calls.push({banner, $container, remove_after});
    });
    return calls;
}

function mock_xhr_error_message(override) {
    override(channel, "xhr_error_message", (message, xhr) =>
        xhr.responseJSON
            ? `${message}: ${Handlebars.escapeExpression(xhr.responseJSON.msg)}`
            : message,
    );
}

function assert_banner_call(call, {intent, label, safe_string = false, $container}) {
    if (safe_string) {
        assert.ok(call.banner.label instanceof Handlebars.SafeString);
        assert.equal(call.banner.label.toString(), label);
    } else {
        assert.equal(call.banner.label, label);
    }
    assert.equal(call.banner.intent, intent);
    assert.deepEqual(call.banner.buttons, []);
    assert.equal(call.banner.close_button, false);
    assert.equal(call.$container[0], $container[0]);
    assert.equal(call.remove_after, 3500);
}

function test_realms_domain_modal(override, add_realm_domain) {
    const $info = $(".realm_domains_info");
    const banner_calls = capture_banner_calls(override);

    $("#add-realm-domain-widget").set_find_results(
        ".new-realm-domain",
        $.create("new-realm-domain-stub"),
    );

    $("#add-realm-domain-widget").set_find_results(
        "input.new-realm-domain-allow-subdomains",
        $("<new-realm-domain-allow-subdomains-stub>"),
    );
    $("<new-realm-domain-allow-subdomains-stub>")[0].checked = false;

    let posted;
    let success_callback;
    let error_callback;
    override(channel, "post", (req) => {
        posted = true;
        assert.equal(req.url, "/json/realm/domains");
        success_callback = req.success;
        error_callback = req.error;
    });

    add_realm_domain();

    assert.ok(posted);

    success_callback();
    assert.equal(banner_calls.length, 1);
    assert_banner_call(banner_calls[0], {
        intent: "success",
        label: "translated: Added successfully!",
        $container: $info,
    });

    error_callback({
        status: 400,
        responseJSON: {msg: "Invalid <domain> & format"},
    });
    assert.equal(banner_calls.length, 2);
    assert_banner_call(banner_calls[1], {
        intent: "danger",
        label: "translated: Failed: Invalid &lt;domain&gt; &amp; format",
        safe_string: true,
        $container: $info,
    });

    error_callback({status: 500});
    assert.equal(banner_calls.length, 3);
    assert_banner_call(banner_calls[2], {
        intent: "danger",
        label: "translated: Failed",
        safe_string: true,
        $container: $info,
    });
}

function test_change_allow_subdomains(override, change_allow_subdomains) {
    const ev = {
        stopPropagation: noop,
    };

    const $info = $(".realm_domains_info");
    const banner_calls = capture_banner_calls(override);
    const domain = "example.com";
    let allow = true;

    let success_callback;
    let error_callback;
    override(channel, "patch", (req) => {
        assert.equal(req.url, "/json/realm/domains/example.com");
        assert.equal(req.data.allow_subdomains, JSON.stringify(allow));
        success_callback = req.success;
        error_callback = req.error;
    });

    const $domain_obj = $.create("domain object");
    $domain_obj.text(domain);

    const $elem_obj = $.create("<elem html>");
    const elem_obj = {to_$: () => $elem_obj};
    const $parents_obj = $.create("parents object");

    $elem_obj.set_parents_result("tr", $parents_obj);
    $parents_obj.set_find_results(".domain", $domain_obj);
    elem_obj.checked = allow;

    change_allow_subdomains.call(elem_obj, ev);

    success_callback();
    assert.equal(banner_calls.length, 1);
    assert_banner_call(banner_calls[0], {
        intent: "success",
        label: "translated: Update successful: Subdomains allowed for example.com",
        $container: $info,
    });

    error_callback({status: 500});
    assert.equal(banner_calls.length, 2);
    assert_banner_call(banner_calls[1], {
        intent: "danger",
        label: "translated: Failed",
        safe_string: true,
        $container: $info,
    });

    allow = false;
    elem_obj.checked = allow;
    change_allow_subdomains.call(elem_obj, ev);
    success_callback();
    assert.equal(banner_calls.length, 3);
    assert_banner_call(banner_calls[2], {
        intent: "success",
        label: "translated: Update successful: Subdomains no longer allowed for example.com",
        $container: $info,
    });
}

function test_delete_realm_domain(override, delete_realm_domain) {
    const $info = $(".realm_domains_info");
    const banner_calls = capture_banner_calls(override);
    const domain = "example.com";

    let success_callback;
    let error_callback;
    override(channel, "del", (req) => {
        assert.equal(req.url, "/json/realm/domains/example.com");
        success_callback = req.success;
        error_callback = req.error;
    });

    const $domain_obj = $.create("delete domain object");
    $domain_obj.text(domain);

    const $elem_obj = $.create("<delete button>");
    const elem_obj = $elem_obj[0];
    const $parents_obj = $.create("delete parents object");

    $elem_obj.set_parents_result("tr", $parents_obj);
    $parents_obj.set_find_results(".domain", $domain_obj);

    delete_realm_domain.call(elem_obj);

    success_callback();
    assert.equal(banner_calls.length, 1);
    assert_banner_call(banner_calls[0], {
        intent: "success",
        label: "translated: Deleted successfully!",
        $container: $info,
    });

    error_callback({
        status: 400,
        responseJSON: {msg: "Domain not found"},
    });
    assert.equal(banner_calls.length, 2);
    assert_banner_call(banner_calls[1], {
        intent: "danger",
        label: "translated: Failed: Domain not found",
        safe_string: true,
        $container: $info,
    });
}

run_test("test_realm_domains_table", ({override}) => {
    mock_xhr_error_message(override);
    settings_realm_domains.setup_realm_domains_modal_handlers();
    test_realms_domain_modal(override, () => $("#submit-add-realm-domain").trigger("click"));
    test_change_allow_subdomains(
        override,
        $("#realm_domains_table").get_on_handler("change", "input.allow-subdomains"),
    );
    test_delete_realm_domain(
        override,
        $("#realm_domains_table").get_on_handler("click", ".delete_realm_domain"),
    );
});
