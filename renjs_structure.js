class FH_Editor extends de.faehub.handle{
	#selectElements = [];
	#handle;
	#count = 1;
	#loaded = this._registryLoaded;

	
	// Two versions 
	// editor version -> json-edit_structure
	// playable version renjs_structure.js
//TODO make one
	constructor(urlPoint = 'index.php/?i=')
	{

		console.info('Running FH_EDITOR on playable version');
		super('selector_holder', 'editor_holder', 'submit');
		this.urlString = urlPoint;		
		this.#loaded.addAttributes(['system', 'chunk', 'unique','schemata']);
		
		
		this.#handle = this; // new de.faehub.handle('selector_holder', 'editor_holder', 'submit');
		let fh_editor = this;
		let myHandle = this.#handle;
		  	let orga = this;
		  	let fieldsReady = this.#loaded;
		let handleMe = this.#handle;
		//this.#handle.addEventListener('init', function(){ fh_editor.init(); } );
		//this.#handle.addEventListener('init', function(){ fh_editor.loaded(); } ); 
		
		this.#handle.addEventListener('init', function(){  
		console.debug("STN in init");
		myHandle.addGame(new STN($( "#story" )[ 0 ])); } ,'addGame(STN)', 'gives game plugin to the handle');
		
		
		this.#handle.addEventListener('ready', function(){ fh_editor.ready(); } ,'ready()', 'calls fh_editor.ready()');
		console.info('listeners were set');

		var needsToBeSaved = false; 
		// regLoaded
		
		  		
		de.faehub.library.stdPostSettings.url = urlPoint;

  		// gets GET
  		let get_settings = { ...de.faehub.library.stdPostSettings };
  		
  		get_settings.method = "GET";
		  		
  		
  		// gets url and context
  		let user_data_setting = { ...get_settings };
  		user_data_setting.url += orga.constructor.USER_DATA;
  		user_data_setting.context = {'orga' : this, 'fieldsReady' : this.#loaded, 'field' : 'unique', 'pass' : ['unique','schemata'], 'event': 'init' };
  		console.debug(user_data_setting, orga.constructor.USER_DATA);
  		let schema_setting = { ...get_settings };
  		schema_setting.url += orga.constructor.SCHEMA_CALL;
  		schema_setting.context = {'orga' : this, 'fieldsReady' : this.#loaded, 'field' : 'schemata', 'pass' : ['unique','schemata'], 'event': 'init' };
  		

  		// gets url and context
  		let chunk_setting = { ...de.faehub.library.stdPostSettings };
  		chunk_setting.url += StoryElement.URI_Call;
  		chunk_setting.data = { 'chunk': "main" };
  		chunk_setting.context = {'orga' : this, 'fieldsReady' : this.#loaded, 'field' : 'chunk', 'pass' : ['chunk','system'], 'event': 'loaded' };

  		// gets url and context
  		let system_setting = { ...de.faehub.library.stdPostSettings };
  		system_setting.url += StoryElement.URI_Call;
  		system_setting.data = { 'chunk': "system" };
  		system_setting.context = {'orga' : this, 'fieldsReady' : this.#loaded, 'field' : 'system', 'pass' : ['chunk','system'], 'event': 'loaded' };



  		de.faehub.library.apiRequest(user_data_setting);
  		de.faehub.library.apiRequest(schema_setting);


  		/* Serialisiert: 'main'-Chunk (haelt die referenzierten Orte, z.B.
  		   Buildings_places.Apartement) MUSS vor 'system' geladen+registriert
  		   sein, sonst rennt system.init seine Cross-Refs ins Leere (Boot-Race).
  		   Fehlschlag von main geloggt, system laeuft trotzdem (Guard faengt Rest) */
  		this.addEventListener('init', () =>{
  			de.faehub.library.apiRequest(chunk_setting)
  				.fail((xhr, status, err) => console.warn('main-Chunk laden fehlgeschlagen — system startet trotzdem, Cross-Refs koennen fehlen.', status, err))
  				.always(() => de.faehub.library.apiRequest(system_setting));
  		}, "chunk->system", "serialisiert: main zuerst, dann system");
  		this.addEventListener('init', () =>{orga.init();}, "init()", "calls init()");
  		
		this.addEventListener('loaded', () =>{orga.loaded();}, "loaded()", "calls loaded()");
		this.addEventListener('loaded', () =>{orga._fireEvent('ready',[orga]);}, "_fires(ready)", "fires ready event");	


		
		
		
		
		// inactive
				this.#handle.addEventListener('ready', (eventname, handle)=>{
						
						// switch off all characters
						let list = handle.givesComponents(Schema, {'name': 'Character'});
						list[0].hasStoryElements.forEach((item)=> item.isActive = false );

						
				},'Active' , 'set all character\'s status on inactive');

		
				this.#handle.addEventListener('ready', (eventname, handle)=>{
				
				console.info('setID');
				
				console.info('shows ' + handle.uniqueID);
				$(".fh-editor-player-ID").text(handle.uniqueID) ;
						
				//set lang
				STN_game_environment.LANGUAGE = STN_game_environment.LANGUAGE_SELECTION[0];
				
				let lang = $('select.fh-editor-language');
				if( lang.length > 0)
					{
						$.each(STN_game_environment.LANGUAGE_SELECTION, function (i, item) {
								lang.append($('<option>', { 
								value: item,
								text : item 
								}));
							});
						lang.on("change",function(){
							STN_game_environment.LANGUAGE = $( this ).val();
								});
					}
},'Language' , 'creates a cbo box for languages');
				
				this.#handle.addEventListener('ready', (eventname, handle)=>{

				console.error("new character " + handle.uniqueID);

				/* [BOOT-DEAD] Keine Nutzerdaten -> noID waere ein bewegungs-
				   unfaehiger Zombie-Charakter. Lieber ganz tot: Kasten auf den
				   Schirm, Engine-Start unterbinden (Guard im 'executes'-Block). */
				if(!handle.uniqueID || handle.uniqueID == "noID")
				{
					de.faehub.bootDead = true;
					console.error("BOOT-DEAD: keine Nutzerdaten (uniqueID='" + handle.uniqueID + "') — Engine startet nicht");
					$('<div>')
						.css({position:'fixed', inset:'0', background:'rgba(0,0,0,0.85)', zIndex:'99999',
							display:'flex', alignItems:'center', justifyContent:'center'})
						.append($('<div>')
							.css({background:'#1d2430', color:'#ffffff', padding:'2em 3em',
								borderRadius:'8px', textAlign:'center', font:'1.2em sans-serif',
								border:'2px solid #58c7c0'})
							.append($('<p>').text('Da ging was schief. Bitte neu laden.'))
							.append($('<button>')
								.text('Neu laden')
								.css({marginTop:'1em', padding:'0.5em 2em', cursor:'pointer',
									font:'inherit', background:'#58c7c0', color:'#10151d',
									border:'none', borderRadius:'4px'})
								.on('click', () => location.reload())))
						.appendTo('body');
					return;
				}

				// enable the players character
				let doesExist = handle.givesComponents(StoryElement, {'used_schema':'Character', 'name': handle.uniqueID} );
				
				if(doesExist.length == 0)
				{
				console.error("new character created");
				let element_original =  handle.givesComponents(StoryElement, {'used_schema':'Character', 'name': "startCharacter"})[0];
				let list = handle.givesComponents(Schema, {'name': 'Character'});
				console.debug('Schema list', list, element_original);
				let element = list[0].cloneStoryElement(handle.uniqueID, element_original);
					element.updateLists();	
					//element.add("Entrance_Tag.new_entrance_tag");
					element.isActive = true;
					
					element.sync();
						
					handle.save_all();
				}else
					doesExist[0].isActive = true;
				
						},'Create new' , 'create a new character if it is not existing');

						
			this.#handle.addEventListener('ready', function(event, handle){
		 /* [BOOT-DEAD] ohne Nutzerdaten kein Engine-Start (Kasten steht schon) */
		 if(de.faehub.bootDead){ console.warn("BOOT-DEAD: Engine-Start uebersprungen"); return; }
		 console.info("start engine ST-E");
				handleMe.selectEngine("stn_e"); // 'engine_name':"ST-E",
					//"ST-E"
			// for all playable elements
				let list = handle.givesComponents(StoryElement, { 'is_executable': true});
						console.debug(handle, list);
						
								let story = $('#story');
								story.height(0.6 * story.width());
								//console.debug($('#story').width());
								
								handle.selectStoryElement(list[0].name)
								.clickEngine();
						
						

			
			},'executes' , 'starts the story element');

					myHandle.addEventListener('ready', () =>{myHandle.done();}, "done()", "calls done()");
		
		
	}
	
	init()
	{
		console.log('init');
		
		let mydisplay = this;
		let handle = this.#handle;
		let connect = function(){console.debug(mydisplay, this);}
		let save_button = $("button.fh-editor-save-story-element-button");
		//let new_button = $("button.fh-editor-new-button");
		let first_selection_element_editor = $("select.fh-editor-engine-selection");
		let second_selection_element_editor = $("select.fh-editor-schema-selection");
		let third_selection_element_editor = $("select.fh-editor-story-element-selection");
		
		

		
		//
		if(first_selection_element_editor.length > 0)
			
			/* gives first selection element a list of engines */
			first_selection_element_editor.on("change",function(){

				let list = handle.givesComponents(Schema, {'engine_name':this.value});

				second_selection_element_editor.each(function(){
							de.faehub.library.componentsToOptions2(list, this) ;

						});

				
				handle.selectEngine(this.value);
				//.printDescription('display_holder');

			});
		
			if(second_selection_element_editor.length > 0)
				/* gives second element a list of schemata */
			second_selection_element_editor.on("change",function(){
				
				let list = handle.givesComponents(StoryElement, {'used_schema':this.value});
				
				third_selection_element_editor.each(function(){
							de.faehub.library.componentsToOptions2(list, this) ;

						});

				handle.selectSchema(this.value)
				.redrawEditor('display_holder', 'editor_holder'); // build a tool here to remove this function out of  the handle class
				//.printDescription('display_holder');


			});
			
			if(third_selection_element_editor.length > 0)
			third_selection_element_editor.on("change",function(){
				
					handle.selectStoryElement(this.value)
					.updateEditor(); //build a tool here for removing this function out of the handle class
					//.printDescription('display_holder');
					



			});
					//but.onclick = function(e){handle.save_all();};
			
		//connect();
		//save_button.on('click', function(){console.debug(mydisplay, this);});

		//	<select class="form-select form-select-lg mb-3" id="first-el" onchange="de.faehub.library.componentsToOptions(editor.givesComponents(Schema, {'engine_name':this.value}), 'second-el'); editor.selectEngine(this.value).printDescription('display_holder');console.log(this.value);" aria-label="size 3 select example"></select>

		
		//var myeditor = this;
		
		
		//this.addEventListener('init', ()=>{$(".fh-editor-save-button").prop("disabled",true);} );
		
	}
	
	loaded()
	{ //console.debug("thats me");
				//this.#handle.addGame(new STN($( "#story" )[ 0 ]));
	}
	
	ready()
	{
	
		
		/*
					
			// for all playable elements
				let list = handle.givesComponents(StoryElement, {'engine_name':handle.engine.name, 'is_executable': true});
						console.debug(list);
	
						$("select.fh-editor-executable-selection").each(function(){
							de.faehub.library.componentsToOptions2(list, this) ;

						})
						.on("click",function(){
								
								let story = $('#story');
								story.height(0.6 * story.width());
								//console.debug($('#story').width());
								
								handle.selectStoryElement(this.value)
								.clickEngine();
						console.log(this.value);

						});
				
			*/
	
	}
	
	done()
	{
		//console.log('done-----------------');
	}
	
	
	eventFirstSelection(){console.debug("alles test");}
	
	set handle(handle)
	{
		this.#handle = handle;
	
	}
	
	get handle(){ return this.#handle;} 
	
	
}



