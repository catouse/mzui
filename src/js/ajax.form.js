/* ========================================================================
 * MZUI: ajaxform.js
 * https://github.com/easysoft/mzui
 * ========================================================================
 * Copyright (c) 2016-2020 cnezsoft.com; Licensed MIT
 * ======================================================================== */


!(function ($, window, undefined) {
    'use strict';

    var NAME = 'mzui.ajaxform';

    var convertFormDataToObject = function(formData) {
        var object = {};
        $.each(Array.from(formData.entries()), function(index, pair) {
            var key = pair[0];
            var value = pair[1];
            if (!object.hasOwnProperty(key)) {
                object[key] = value;
                return;
            }
            if(!Array.isArray(object[key])){
                object[key] = [object[key]];
            }
            object[key].push(value);
        });
        return object;
    };

    var convertObjectToFormData = function(object) {
        if (object instanceof FormData) {
            return object;
        }
        var formData = new FormData();
        $.each(object, function(key, value) {
            if (Array.isArray(value)) {
                $.each(value, function(index, val) {
                    formData.append(key, val);
                });
            } else {
                formData.append(key, value);
            }
        });
        return formData;
    };

    var setAjaxForm = function ($form, options) {
        if (!$form.length || $form.data(NAME)) return;
        $form.data(NAME, 1);

        var callEvent = function (name, data) {
            var result;
            var event = $.Event(name);
            if (!Array.isArray(data)) data = [data];
            $form.trigger(event, data);
            result = event.result;
            if (options && typeof options[name] === 'function') {
                result = options[name].apply($form, data);
            }
            return result;
        };

        // Messages come from the server, so they are escaped by default. Set the
        // htmlMessage option (or data-html-message) to render them as markup.
        var toMessageHtml = function (message) {
            if (Array.isArray(message)) {
                if (message.length > 1) {
                    return '<ul><li>' + $.map(message, toMessageHtml).join('</li><li>') + '</li></ul>';
                }
                return toMessageHtml(message[0]);
            }
            return options.htmlMessage ? message : $.escapeHtml(message);
        };

        var showMessage = function (message) {
            var $message = $form.find('.form-message');
            if ($message.length) {
                var $content = $message.find('.content');
                ($content.length ? $content : $message).html(toMessageHtml(message));
                $message.show();
            } else {
                $.messager.warning(toMessageHtml(message), { time: 10000, html: true });
            }
        };

        $form.on('submit', function (e) {
            e.preventDefault();

            var form = $form[0];

            var formData = convertFormDataToObject(new FormData(form));
            var userSubmitData = callEvent('onSubmit', [formData]);
            if (userSubmitData === false) return;
            if (userSubmitData !== undefined) {
                formData = userSubmitData;
            }

            if (options.dataConverter) {
                formData = options.dataConverter(formData);
            }

            var $submitBtn = $form.find('[type="submit"]').attr('disabled', 'disabled').addClass('disabled loading');
            $.ajax({
                url: options.url || form.action,
                type: options.type || form.method,
                processData: false,
                contentType: false,
                dataType: options.dataType || $form.data('type') || 'json',
                data: convertObjectToFormData(formData),
                success: function (response, status) {
                    var userResponse = callEvent('onResponse', [response, status]);
                    if (userResponse === false) return;
                    if (userResponse !== undefined) {
                        response = userResponse;
                    }
                    try {
                        if (typeof response === 'string') response = JSON.parse(response);
                        if (callEvent('onSuccess', response) !== false) {
                            if (response.result === 'success') {
                                var locate = options.locate || response.locate;
                                var locateHandler;
                                if(locate) {
                                    // location.reload must stay bound to its own
                                    // location object, detaching it throws
                                    // "Illegal invocation" once called.
                                    if ((locate === 'parent' || locate === 'top') && window[locate]) {
                                        locateHandler = function() {
                                            window[locate].location.reload();
                                        };
                                    } else if (locate === 'self' || locate === 'reload') {
                                        locateHandler = function() {
                                            window.location.reload();
                                        };
                                    } else {
                                        locateHandler = function() {
                                            window.location.href = locate;
                                        };
                                    }
                                }
                                if (response.message) {
                                    $.messager.success(response.message);
                                    if (locateHandler) {
                                        setTimeout(locateHandler, 1200);
                                    }
                                } else {
                                    if (locateHandler) locateHandler();
                                }
                            } else {
                                var message = response.message || response.reason || response.error;
                                if (message) {
                                    if ($.isPlainObject(message)) {
                                        $.each(message, function (msgId, msg) {
                                            var msgHtml = toMessageHtml(msg);
                                            // Matching by property instead of by
                                            // selector keeps a server-supplied id
                                            // out of the selector string.
                                            var $group = $form.find('[name], [id]').filter(function () {
                                                return this.name === msgId || this.id === msgId;
                                            }).closest('.control');
                                            if ($group.length) {
                                                var $msg = $group.find('.help-text');
                                                if (!$msg.length) {
                                                    $group.append($('<div class="help-text"/>').html(msgHtml));
                                                } else {
                                                    $msg.html(msgHtml);
                                                }
                                                $group.addClass('has-error');
                                            } else {
                                                showMessage(msg);
                                            }
                                        });
                                    } else {
                                        showMessage(message);
                                    }
                                }
                            }
                        }
                    } catch (e) {
                        if (callEvent('onError', ['Error response.']) !== false) {
                            showMessage(response || 'No response.');
                        }
                    }
                    callEvent('onResult', response);
                },
                error: function (xhr, errorType, error) {
                    if (callEvent('onError', [error, errorType, xhr]) !== false) {
                        showMessage('error: ' + error);
                        if (window.v && window.v.lang.timeout) {
                            $.messager.danger(window.v.lang.timeout);
                        }
                    }
                },
                complete: function (xhr, status) {
                    $submitBtn.attr('disabled', null).removeClass('disabled loading');
                    callEvent('onComplete', {xhr: xhr, status: status});
                }
            });
        }).on('change', function (e) {
            $form.find('.form-message').hide();
            $(e.target).closest('.control').removeClass('has-error');
        });

        callEvent('init');
    };

    $.ajaxForm = setAjaxForm;
    $.convertObjectToFormData = convertObjectToFormData;
    $.convertFormDataToObject = convertFormDataToObject;

    $.fn.ajaxform = function (options) {
        return $(this).each(function () {
            var $form = $(this);
            setAjaxForm($form, $.extend($form.data(), options));
        });
    };

    $(function () { $('.ajaxform').ajaxform(); });

}(CoreLib, window, undefined));
