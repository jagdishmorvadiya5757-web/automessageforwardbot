import os
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock
from schedule_tools import schedule_reason
from message_tools import clean_telegram_references, transform_text, send_copy, CopyUnavailable

class TextTests(unittest.TestCase):
    def test_replace_mentions_and_telegram_links(self):
        self.assertEqual(clean_telegram_references("@SourceOne https://t.me/source/42, t.me/+invite @SourceTwo!", "@MyChannel"), "@MyChannel @MyChannel, @MyChannel @MyChannel!")
    def test_remove_matches(self):
        self.assertEqual(clean_telegram_references("Join @SourceOne.", ""), "Join .")
    def test_preserve_email_other_links_and_numbers(self):
        text = "mail@source.com https://example.com/@SourceOne BTC 123.45"
        self.assertEqual(clean_telegram_references(text, "@MyChannel"), text)
    def test_header_footer_added_after_cleaner(self):
        self.assertEqual(transform_text("@SourceOne", {"regex_cleaner":True,"header_text":"@MyHeader","footer_text":"t.me/myfooter"}), "@MyHeader\n\nt.me/myfooter")
    def test_existing_replacements_and_limits(self):
        self.assertEqual(transform_text("hello", {"replacements":[{"from":"hello","to":"world"}]}), "world")
        self.assertEqual(len(transform_text("x"*5000, {}, True)), 1024)
    def test_disabled_cleaner(self):
        self.assertEqual(transform_text("@SourceOne", {}), "@SourceOne")

class CopyTests(unittest.IsolatedAsyncioTestCase):
    def message(self, protected=False):
        return SimpleNamespace(media=object(), photo=object(), document=None, file=SimpleNamespace(size=5,name=None), get_chat=AsyncMock(return_value=SimpleNamespace(noforwards=protected)))
    async def test_clone_downloads_uploads_and_deletes(self):
        paths=[]
        async def download(message, file, progress_callback):
            paths.append(file)
            with open(file,"wb") as f: f.write(b"photo")
            return file
        async def send(destination, **kwargs):
            self.assertTrue(os.path.isfile(kwargs["file"]))
            self.assertEqual(kwargs["caption"], "edited")
        client=SimpleNamespace(download_media=download,send_file=send)
        await send_copy(client,"dest",self.message(),"edited",True)
        self.assertFalse(os.path.exists(paths[0]))
    async def test_cleanup_on_upload_failure(self):
        paths=[]
        async def download(message, file, progress_callback):
            paths.append(file)
            with open(file,"wb") as f: f.write(b"photo")
            return file
        client=SimpleNamespace(download_media=download,send_file=AsyncMock(side_effect=RuntimeError("upload failed")))
        with self.assertRaises(RuntimeError): await send_copy(client,"dest",self.message(),"edited",True)
        self.assertFalse(os.path.exists(paths[0]))
    async def test_protected_media_never_downloaded_caption_still_sent(self):
        client=SimpleNamespace(download_media=AsyncMock(),send_file=AsyncMock(),send_message=AsyncMock())
        await send_copy(client,"dest",self.message(True),"caption",True)
        client.download_media.assert_not_called()
        client.send_file.assert_not_called()
        client.send_message.assert_awaited_once_with("dest","caption",parse_mode=None)
    async def test_protected_media_without_caption_reports_reason(self):
        client=SimpleNamespace(download_media=AsyncMock(),send_file=AsyncMock(),send_message=AsyncMock())
        with self.assertRaisesRegex(CopyUnavailable,"protected"): await send_copy(client,"dest",self.message(True),"",True)
        client.download_media.assert_not_called()
        client.send_message.assert_not_called()
    async def test_oversize_media_sends_caption_without_download(self):
        message=self.message(); message.file.size=51*1024*1024
        client=SimpleNamespace(download_media=AsyncMock(),send_message=AsyncMock())
        await send_copy(client,"dest",message,"caption",True)
        client.download_media.assert_not_called()
        client.send_message.assert_awaited_once_with("dest","caption",parse_mode=None)
    async def test_oversize_media_without_caption_reports_size(self):
        message=self.message(); message.file.size=51*1024*1024
        client=SimpleNamespace(download_media=AsyncMock(),send_message=AsyncMock())
        with self.assertRaisesRegex(CopyUnavailable,"size"): await send_copy(client,"dest",message,"",True)
    async def test_failed_download_sends_caption(self):
        client=SimpleNamespace(download_media=AsyncMock(return_value=None),send_file=AsyncMock(),send_message=AsyncMock())
        await send_copy(client,"dest",self.message(),"caption",True)
        client.send_file.assert_not_called()
        client.send_message.assert_awaited_once_with("dest","caption",parse_mode=None)
    async def test_link_preview_sent_as_text_in_both_modes(self):
        MessageMediaWebPage=type("MessageMediaWebPage",(),{})
        for clone in (False,True):
            message=SimpleNamespace(media=MessageMediaWebPage(),photo=None,document=None,get_chat=AsyncMock(return_value=SimpleNamespace(noforwards=False)))
            client=SimpleNamespace(send_file=AsyncMock(),send_message=AsyncMock())
            await send_copy(client,"dest",message,"see https://example.com",clone)
            client.send_file.assert_not_called()
            client.send_message.assert_awaited_once_with("dest","see https://example.com",parse_mode=None)
    async def test_link_preview_keeps_full_text_limit(self):
        from message_tools import has_file_media
        MessageMediaWebPage=type("MessageMediaWebPage",(),{})
        message=SimpleNamespace(media=MessageMediaWebPage())
        self.assertFalse(has_file_media(message))
        self.assertEqual(len(transform_text("x"*3000,{},has_file_media(message))),3000)
    async def test_normal_mode_protected_media_falls_back_to_caption(self):
        ChatForwardsRestrictedError=type("ChatForwardsRestrictedError",(Exception,),{})
        client=SimpleNamespace(send_file=AsyncMock(side_effect=ChatForwardsRestrictedError()),send_message=AsyncMock())
        await send_copy(client,"dest",self.message(),"caption",False)
        client.send_message.assert_awaited_once_with("dest","caption",parse_mode=None)
    async def test_normal_mode_other_errors_still_raise(self):
        client=SimpleNamespace(send_file=AsyncMock(side_effect=RuntimeError("boom")),send_message=AsyncMock())
        with self.assertRaises(RuntimeError): await send_copy(client,"dest",self.message(),"caption",False)
        client.send_message.assert_not_called()
    async def test_old_path_unchanged(self):
        message=self.message(); client=SimpleNamespace(send_file=AsyncMock())
        await send_copy(client,"dest",message,"text",False)
        client.send_file.assert_awaited_once_with("dest",file=message.media,caption="text")
    async def test_empty_transformed_message_not_sent(self):
        message=SimpleNamespace(media=None,get_chat=AsyncMock(return_value=SimpleNamespace(noforwards=False)))
        client=SimpleNamespace(send_message=AsyncMock())
        with self.assertRaisesRegex(CopyUnavailable,"empty"): await send_copy(client,"dest",message,"",True)
        client.send_message.assert_not_called()


class WorkerPathTests(unittest.IsolatedAsyncioTestCase):
    def load_function(self, name, namespace):
        # Execute the actual orchestration function without importing login/env code.
        import ast
        from pathlib import Path
        tree = ast.parse(Path(__file__).with_name("main.py").read_text())
        function = next(n for n in tree.body if isinstance(n, ast.AsyncFunctionDef) and n.name == name)
        module = ast.Module(body=[function], type_ignores=[])
        exec(compile(module, "main.py", "exec"), namespace)
        return namespace[name]

    async def test_live_worker_uses_clone_setting_and_releases_once(self):
        import asyncio
        class Queue:
            def __init__(self): self.calls = 0
            async def get(self):
                self.calls += 1
                if self.calls > 1: raise asyncio.CancelledError()
                return {"destination":"@dest","rule_id":"rule","message":object(),"text":"edited","clone_mode":True,"msg_ref":"7","delay":0}
            def task_done(self): pass
        rt = SimpleNamespace(user_id="user",client=object(),forward_queue=Queue(),global_paused=False,watermark="",rules=[{"id":"rule","clone_mode":True}])
        send=AsyncMock(side_effect=CopyUnavailable("protected")); release=AsyncMock(); log=AsyncMock()
        scope={"UserRuntime":object,"schedule_reason":schedule_reason,"transform_text":transform_text,"has_file_media":lambda m:False,"send_copy":send,"release_forwarding_slot":release,"post_log":log,"FORWARD_DELAY":0,"FloodWaitError":type("FloodWaitError",(Exception,),{}),"RPCError":type("RPCError",(Exception,),{}),"asyncio":asyncio}
        function=self.load_function("forward_worker",scope)
        with self.assertRaises(asyncio.CancelledError): await function(rt)
        self.assertTrue(send.await_args.args[-1])
        release.assert_awaited_once_with("user","rule")
        self.assertEqual(log.await_args.args[2],"error")

    async def test_history_uses_same_copy_path(self):
        import asyncio
        from datetime import datetime,timezone,timedelta
        message=SimpleNamespace(id=7,date=datetime.now(timezone.utc),media=object())
        async def messages(*args,**kwargs): yield message
        rule={"id":"rule","source":"@source","destination":"@dest","backfill_from":"2026-12-19","clone_mode":True,"regex_cleaner":True,"regex_replacement":"@MyChannel"}
        rt=SimpleNamespace(global_paused=False,watermark="",rules=[rule],user_id="user",client=SimpleNamespace(get_entity=AsyncMock(return_value="chat"),iter_messages=messages),backfill_state={},backfill_running={"rule"})
        send=AsyncMock(); log=AsyncMock(); release=AsyncMock()
        scope={"UserRuntime":object,"schedule_reason":schedule_reason,"POLL_INTERVAL":0,"has_file_media":lambda m:True,"parse_day":lambda value,end_of_day=False:(datetime.now(timezone.utc)-timedelta(days=1)) if value else None,"datetime":datetime,"timezone":timezone,"timedelta":timedelta,"report_backfill":AsyncMock(),"entity_arg":lambda x:x,"FORWARD_DELAY":0,"message_text":lambda msg:"@SourceOne","filter_reason":lambda *args:None,"media_reason":lambda *args:None,"reserve_forwarding_slot":AsyncMock(return_value={"allowed":True}),"send_copy":send,"transform_text":transform_text,"release_forwarding_slot":release,"post_log":log,"FloodWaitError":type("FloodWaitError",(Exception,),{}),"asyncio":SimpleNamespace(sleep=AsyncMock())}
        function=self.load_function("run_backfill",scope)
        await function(rt,rule)
        send.assert_awaited_once_with(rt.client,"chat",message,"@MyChannel",True)
        release.assert_not_called()
        self.assertEqual(log.await_args.args[2],"forwarded")


class WatermarkTests(unittest.TestCase):
    def test_text_and_media_caption_credit(self):
        for media in (True, False):
            self.assertEqual(transform_text('Post', {'website_watermark': 'via EaseMyChannel'}, media), 'Post\n\nvia EaseMyChannel')
            self.assertEqual(transform_text('', {'website_watermark': 'via EaseMyChannel'}, media), 'via EaseMyChannel')
    def test_caption_credit_survives_truncation(self):
        result = transform_text('x'*2000, {'website_watermark': 'via EaseMyChannel'}, True)
        self.assertLessEqual(len(result), 1024)
        self.assertTrue(result.endswith('\n\nvia EaseMyChannel'))
    def test_pro_and_admin_without_credit(self):
        self.assertEqual(transform_text('Post', {'website_watermark': ''}), 'Post')


class PausePathTests(WorkerPathTests):
    async def test_paused_queued_job_is_released_without_send_or_log(self):
        import asyncio
        class Queue:
            def __init__(self): self.calls = 0
            async def get(self):
                self.calls += 1
                if self.calls > 1: raise asyncio.CancelledError()
                return dict(destination='@dest',rule_id='rule',message=object(),text='post',msg_ref='7',delay=0)
            def task_done(self): pass
        rt=SimpleNamespace(user_id='user',forward_queue=Queue(),global_paused=True)
        send=AsyncMock(); release=AsyncMock(); log=AsyncMock()
        scope=dict(UserRuntime=object,send_copy=send,release_forwarding_slot=release,post_log=log,FORWARD_DELAY=0,FloodWaitError=type('FloodWaitError',(Exception,),{}),RPCError=type('RPCError',(Exception,),{}),asyncio=asyncio)
        function=self.load_function('forward_worker',scope)
        with self.assertRaises(asyncio.CancelledError): await function(rt)
        send.assert_not_awaited()
        log.assert_not_awaited()
        release.assert_awaited_once_with('user','rule')
    async def test_paused_live_event_does_not_reserve_or_log(self):
        import ast
        from pathlib import Path
        tree=ast.parse(Path(__file__).with_name('main.py').read_text())
        f=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='make_message_handler')
        scope={'UserRuntime':object,'post_log':AsyncMock(),'reserve_forwarding_slot':AsyncMock()}
        exec(compile(ast.Module(body=[f],type_ignores=[]),'main.py','exec'),scope)
        event=SimpleNamespace(get_chat=AsyncMock())
        await scope['make_message_handler'](SimpleNamespace(global_paused=True))(event)
        event.get_chat.assert_not_awaited()
        scope['post_log'].assert_not_awaited()
        scope['reserve_forwarding_slot'].assert_not_awaited()

if __name__ == "__main__": unittest.main()
